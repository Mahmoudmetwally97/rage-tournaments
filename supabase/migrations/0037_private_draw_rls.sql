-- 0037: the draw (rooms, players per room, matches) is private server-side. Non-staff can only read their OWN room/matches/results.
-- Everyone else gets the bracket only through public_bracket(), and only once the tournament bracket is published.
-- Team (SD) tournaments are NOT changed: their bracket stays public as before.

CREATE OR REPLACE FUNCTION my_regs() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT id FROM registrations WHERE user_id = auth.uid()
  UNION SELECT registration_id FROM registration_roster_members WHERE user_id = auth.uid();
$$;
CREATE OR REPLACE FUNCTION my_groups() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT group_id FROM group_participants WHERE registration_id IN (SELECT my_regs());
$$;
CREATE OR REPLACE FUNCTION my_matches() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT match_id FROM match_participants WHERE registration_id IN (SELECT my_regs());
$$;
CREATE OR REPLACE FUNCTION draw_open_stage(p_stage uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE((SELECT t.competition_type = 'team' OR (auth.uid() IS NOT NULL AND is_tournament_staff(t.id)) FROM stages s JOIN tournaments t ON t.id = s.tournament_id WHERE s.id = p_stage), false);
$$;
CREATE OR REPLACE FUNCTION draw_open_group(p_group uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE((SELECT draw_open_stage(g.stage_id) FROM groups g WHERE g.id = p_group), false);
$$;
CREATE OR REPLACE FUNCTION draw_open_match(p_match uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE((SELECT draw_open_stage(m.stage_id) FROM matches m WHERE m.id = p_match), false);
$$;
REVOKE ALL ON FUNCTION my_regs(), my_groups(), my_matches(), draw_open_stage(uuid), draw_open_group(uuid), draw_open_match(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION my_regs(), my_groups(), my_matches(), draw_open_stage(uuid), draw_open_group(uuid), draw_open_match(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public read groups" ON groups;
DROP POLICY IF EXISTS "Public read group_participants" ON group_participants;
DROP POLICY IF EXISTS "Public read matches" ON matches;
DROP POLICY IF EXISTS "Public read match_participants" ON match_participants;
DROP POLICY IF EXISTS "Public read stage_qualifications" ON stage_qualifications;
DROP POLICY IF EXISTS "Public read approved results" ON match_results;

CREATE POLICY "Read own or staff groups" ON groups FOR SELECT USING (draw_open_stage(stage_id) OR id IN (SELECT my_groups()));
CREATE POLICY "Read own or staff group_participants" ON group_participants FOR SELECT USING (draw_open_group(group_id) OR registration_id IN (SELECT my_regs()) OR group_id IN (SELECT my_groups()));
CREATE POLICY "Read own or staff matches" ON matches FOR SELECT USING (draw_open_stage(stage_id) OR group_id IN (SELECT my_groups()) OR id IN (SELECT my_matches()));
CREATE POLICY "Read own or staff match_participants" ON match_participants FOR SELECT USING (draw_open_match(match_id) OR registration_id IN (SELECT my_regs()) OR match_id IN (SELECT my_matches()));
CREATE POLICY "Read own or staff stage_qualifications" ON stage_qualifications FOR SELECT USING (draw_open_stage(from_stage_id) OR registration_id IN (SELECT my_regs()));
CREATE POLICY "Read own or staff results" ON match_results FOR SELECT USING (
  auth.uid() = submitted_by
  OR EXISTS (SELECT 1 FROM matches m JOIN stages s ON s.id = m.stage_id WHERE m.id = match_id AND is_tournament_staff(s.tournament_id))
  OR (approval_status = 'approved' AND (draw_open_match(match_id) OR registration_id IN (SELECT my_regs()) OR match_id IN (SELECT my_matches())))
);

-- Public standings keep working for everyone: the view reads as its owner and only outputs approved aggregates (hidden players skipped).
CREATE OR REPLACE VIEW tournament_standings WITH (security_invoker = false) AS
SELECT tournament_id, registration_id, ign, total_points, total_kills, best_placement, matches_played,
       row_number() OVER (PARTITION BY tournament_id ORDER BY total_points DESC, total_kills DESC, best_placement ASC NULLS LAST, ign) AS rank
FROM (
  SELECT s.tournament_id, mr.registration_id, COALESCE(NULLIF(trim(r.display_override), ''), r.ign_snapshot) AS ign,
         sum(mr.points_awarded) AS total_points, sum(mr.kills) AS total_kills,
         min(mr.placement) AS best_placement, count(*) AS matches_played
  FROM match_results mr
  JOIN matches m ON m.id = mr.match_id
  JOIN stages s ON s.id = m.stage_id
  JOIN registrations r ON r.id = mr.registration_id
  WHERE mr.is_current AND mr.approval_status = 'approved' AND NOT r.hidden_public
  GROUP BY s.tournament_id, mr.registration_id, COALESCE(NULLIF(trim(r.display_override), ''), r.ign_snapshot)
) t;
GRANT SELECT ON tournament_standings TO anon, authenticated;

-- Profile match lists must not reveal an unpublished draw (the player themself, staff, and team tournaments are unchanged).
CREATE OR REPLACE FUNCTION profile_matches(p_user uuid)
RETURNS TABLE (match_id uuid, slug text, title_en text, title_ar text, round_number int, match_number int, m_status text, scheduled_at timestamptz, reg_name text, score_a int, score_b int, my_slot int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT m.id, t.slug, t.title_en, t.title_ar, m.round_number, m.match_number, m.status, m.scheduled_at, COALESCE(NULLIF(trim(r.display_override), ''), r.ign_snapshot), m.score_a, m.score_b, mp.slot_number
  FROM match_participants mp
  JOIN registrations r ON r.id = mp.registration_id
  JOIN matches m ON m.id = mp.match_id
  JOIN stages s ON s.id = m.stage_id
  JOIN tournaments t ON t.id = s.tournament_id
  WHERE t.status <> 'draft' AND r.status IN ('confirmed', 'checked_in') AND (NOT r.hidden_public OR auth.uid() = p_user)
    AND (t.competition_type = 'team' OR t.bracket_published OR auth.uid() = p_user OR (auth.uid() IS NOT NULL AND is_tournament_staff(t.id)))
    AND (r.user_id = p_user OR EXISTS (SELECT 1 FROM registration_roster_members rm WHERE rm.registration_id = r.id AND rm.user_id = p_user))
  ORDER BY coalesce(m.scheduled_at, 'infinity'::timestamptz), m.round_number, m.match_number;
$$;
