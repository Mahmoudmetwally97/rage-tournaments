-- 0036: FFA bracket is a draft (admins only) until published. public_bracket() returns the rooms and players per stage; for non-staff it returns nothing unless published.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS bracket_published boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION admin_set_bracket_published(p_tournament_id uuid, p_published boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_old boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT bracket_published INTO v_old FROM tournaments WHERE id = p_tournament_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  UPDATE tournaments SET bracket_published = COALESCE(p_published, false) WHERE id = p_tournament_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'bracket_publish', 'tournament', p_tournament_id, jsonb_build_object('published', v_old), jsonb_build_object('published', COALESCE(p_published, false)));
  RETURN jsonb_build_object('published', COALESCE(p_published, false));
END $$;
REVOKE ALL ON FUNCTION admin_set_bracket_published(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_set_bracket_published(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public_bracket(p_slug text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_t tournaments%ROWTYPE; v_staff boolean; v_stages jsonb;
BEGIN
  SELECT * INTO v_t FROM tournaments WHERE slug = p_slug;
  IF NOT FOUND OR v_t.status = 'draft' THEN RETURN jsonb_build_object('available', false); END IF;
  IF v_t.competition_type = 'team' THEN RETURN jsonb_build_object('available', false); END IF;
  v_staff := auth.uid() IS NOT NULL AND is_tournament_staff(v_t.id, ARRAY['tournament_manager']);
  IF NOT v_t.bracket_published AND NOT v_staff THEN RETURN jsonb_build_object('available', false); END IF;
  SELECT COALESCE(jsonb_agg(sj ORDER BY (sj->>'order')::int), '[]'::jsonb) INTO v_stages FROM (
    SELECT jsonb_build_object(
      'order', s.stage_order, 'name_ar', s.name_ar, 'name_en', s.name_en, 'status', s.status, 'rule', s.advance_rule, 'qualify', s.qualify_count,
      'groups', COALESCE((
        SELECT jsonb_agg(gj ORDER BY (gj->>'order')::int) FROM (
          SELECT jsonb_build_object('name', g.name, 'order', g.group_order, 'status', COALESCE((SELECT CASE WHEN bool_and(m.status = 'completed') THEN 'completed' WHEN bool_or(m.status = 'live') THEN 'live' ELSE 'pending' END FROM matches m WHERE m.group_id = g.id), 'pending'),
            'players', COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name', CASE WHEN r.hidden_public THEN '—' ELSE COALESCE(NULLIF(trim(r.display_override), ''), r.ign_snapshot) END,
                'points', COALESCE(t.pts, 0), 'kills', COALESCE(t.kl, 0), 'scored', t.pts IS NOT NULL,
                'qualified', EXISTS (SELECT 1 FROM stage_qualifications sq WHERE sq.from_stage_id = s.id AND sq.registration_id = gp.registration_id))
                ORDER BY t.pts DESC NULLS LAST, t.kl DESC NULLS LAST, gp.seed_in_group)
              FROM group_participants gp JOIN registrations r ON r.id = gp.registration_id
              LEFT JOIN LATERAL (SELECT sum(mr.points_awarded) AS pts, sum(mr.kills) AS kl FROM match_results mr JOIN matches m2 ON m2.id = mr.match_id
                                 WHERE m2.group_id = g.id AND mr.registration_id = gp.registration_id AND mr.is_current AND mr.approval_status = 'approved') t ON true
              WHERE gp.group_id = g.id), '[]'::jsonb)) AS gj
          FROM groups g WHERE g.stage_id = s.id) q), '[]'::jsonb)) AS sj
    FROM stages s WHERE s.tournament_id = v_t.id) z;
  RETURN jsonb_build_object('available', true, 'published', v_t.bracket_published, 'staff', v_staff, 'tournament_status', v_t.status, 'stages', v_stages);
END $$;
REVOKE ALL ON FUNCTION public_bracket(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public_bracket(text) TO anon, authenticated;
