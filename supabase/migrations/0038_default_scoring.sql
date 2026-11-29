-- 0038: every tournament starts with a placeholder scoring table (same defaults as rage-cup),
-- so entering results never fails on a missing rule. The organizer's own save clears is_default.
-- The rules page labels these values as placeholders; they are not an organizer decision.

ALTER TABLE tournament_scoring_rules ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION seed_default_scoring() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tournament_scoring_rules WHERE tournament_id = NEW.id) THEN
    INSERT INTO tournament_scoring_rules (tournament_id, version, placement_points, kill_points, win_points, round_count, aggregation_mode, tie_breaker_rules, is_active, is_default)
    VALUES (NEW.id, 1,
      '{"1":10,"2":8,"3":6,"4":5,"5":4,"6":3,"7":2,"8":1}'::jsonb, 1, 0, 1, 'aggregate',
      '["total_points","total_kills","best_placement","seed"]'::jsonb, true, true);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tournaments_seed_scoring ON tournaments;
CREATE TRIGGER tournaments_seed_scoring AFTER INSERT ON tournaments FOR EACH ROW EXECUTE FUNCTION seed_default_scoring();

-- backfill tournaments that were created without any rule
INSERT INTO tournament_scoring_rules (tournament_id, version, placement_points, kill_points, win_points, round_count, aggregation_mode, tie_breaker_rules, is_active, is_default)
SELECT t.id, 1,
  '{"1":10,"2":8,"3":6,"4":5,"5":4,"6":3,"7":2,"8":1}'::jsonb, 1, 0, 1, 'aggregate',
  '["total_points","total_kills","best_placement","seed"]'::jsonb, true, true
FROM tournaments t
WHERE NOT EXISTS (SELECT 1 FROM tournament_scoring_rules r WHERE r.tournament_id = t.id);

CREATE OR REPLACE FUNCTION admin_set_scoring(p_tournament_id uuid, p_placement jsonb, p_kill numeric, p_rounds integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  UPDATE tournament_scoring_rules
     SET placement_points = p_placement, kill_points = p_kill, round_count = GREATEST(p_rounds,1), is_default = false
   WHERE tournament_id = p_tournament_id AND is_active;
  IF NOT FOUND THEN
    INSERT INTO tournament_scoring_rules (tournament_id, version, placement_points, kill_points, win_points, round_count, is_active, is_default)
    VALUES (p_tournament_id, 1, p_placement, p_kill, 0, GREATEST(p_rounds,1), true, false);
  END IF;
END $$;

-- same body as 0030, plus a human message instead of a raw NOT NULL violation
CREATE OR REPLACE FUNCTION admin_save_match_results(p_match_id uuid, p_rows jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tid uuid; v_rule tournament_scoring_rules%ROWTYPE; r jsonb; v_rank integer; v_kills integer;
  v_pts numeric; v_count integer := 0; v_prev text;
BEGIN
  SELECT s.tournament_id INTO v_tid FROM matches m JOIN stages s ON s.id = m.stage_id WHERE m.id = p_match_id;
  IF v_tid IS NULL THEN RAISE EXCEPTION 'MATCH_NOT_FOUND'; END IF;
  IF NOT is_tournament_staff(v_tid, ARRAY['tournament_manager','referee']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v_rule FROM tournament_scoring_rules WHERE tournament_id = v_tid AND is_active
    ORDER BY version DESC LIMIT 1;
  IF v_rule.id IS NULL THEN
    RAISE EXCEPTION 'حدد نقاط المراكز والكيلز من تبويب القواعد أولاً / Set placement and kill points in Rules & scoring first';
  END IF;
  SELECT status INTO v_prev FROM matches WHERE id = p_match_id;
  UPDATE match_results SET is_current = false WHERE match_id = p_match_id AND is_current;
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    v_rank := NULLIF(r->>'rank','')::integer;
    v_kills := COALESCE(NULLIF(r->>'kills','')::integer, 0);
    IF v_kills < 0 THEN RAISE EXCEPTION 'BAD_KILLS'; END IF;
    IF NOT EXISTS (SELECT 1 FROM match_participants WHERE match_id = p_match_id AND registration_id = (r->>'registration_id')::uuid) THEN
      RAISE EXCEPTION 'NOT_IN_MATCH';
    END IF;
    v_pts := COALESCE((v_rule.placement_points ->> v_rank::text)::numeric, 0) + v_kills * v_rule.kill_points;
    INSERT INTO match_results (match_id, registration_id, version, placement, kills, score, points_awarded,
      source, approval_status, is_current, submitted_by, approved_by, approved_at)
    VALUES (p_match_id, (r->>'registration_id')::uuid,
      COALESCE((SELECT max(version) FROM match_results WHERE match_id = p_match_id), 0) + 1,
      v_rank, v_kills, v_pts, v_pts, 'admin_entry', 'approved', true, auth.uid(), auth.uid(), now());
    v_count := v_count + 1;
  END LOOP;
  UPDATE matches SET status = 'completed' WHERE id = p_match_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'match_results_save', 'match', p_match_id, jsonb_build_object('status', v_prev), jsonb_build_object('rows', v_count));
  RETURN jsonb_build_object('saved', v_count);
END $$;
