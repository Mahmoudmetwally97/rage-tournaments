-- 0062: a 1v1 / Sniper 1v1 knockout bracket is public like a team bracket.
-- Only FFA draws stay private (room draw is secret until published). Single and double elimination show who plays whom.
CREATE OR REPLACE FUNCTION draw_open_stage(p_stage uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE((SELECT t.competition_type = 'team' OR s.format IN ('single_elim', 'double_elim') OR (auth.uid() IS NOT NULL AND is_tournament_staff(t.id)) FROM stages s JOIN tournaments t ON t.id = s.tournament_id WHERE s.id = p_stage), false);
$$;
