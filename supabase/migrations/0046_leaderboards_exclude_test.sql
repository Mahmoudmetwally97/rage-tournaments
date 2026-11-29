-- 0046: keep demo/test tournaments off the public leaderboards.
-- Both boards now skip tournaments flagged is_test, so fixtures and QA runs never show in public.

CREATE OR REPLACE FUNCTION public_player_leaderboard(p_slug text, p_limit integer DEFAULT 100)
RETURNS TABLE(rank integer, ign text, points numeric, kills bigint, played bigint, win_streak integer)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH t AS (SELECT id FROM tournaments WHERE slug = p_slug AND NOT COALESCE(is_test, false) LIMIT 1),
  base AS (
    SELECT ts.rank, ts.ign, ts.total_points, ts.total_kills, ts.matches_played, ts.registration_id
    FROM tournament_standings ts JOIN t ON t.id = ts.tournament_id
  ),
  hist AS (
    SELECT mr.registration_id, mr.placement,
           row_number() OVER (PARTITION BY mr.registration_id ORDER BY mr.created_at DESC) AS rn
    FROM match_results mr
    JOIN matches m ON m.id = mr.match_id
    JOIN stages s ON s.id = m.stage_id
    JOIN t ON t.id = s.tournament_id
    WHERE mr.is_current AND mr.approval_status = 'approved'
  ),
  first_miss AS (
    SELECT registration_id, min(rn) AS rn FROM hist WHERE placement IS DISTINCT FROM 1 GROUP BY registration_id
  ),
  streak AS (
    SELECT h.registration_id, count(*)::integer AS win_streak
    FROM hist h LEFT JOIN first_miss f ON f.registration_id = h.registration_id
    WHERE h.placement = 1 AND (f.rn IS NULL OR h.rn < f.rn)
    GROUP BY h.registration_id
  )
  SELECT b.rank, b.ign, b.total_points, b.total_kills::bigint, b.matches_played::bigint, COALESCE(s.win_streak, 0)
  FROM base b LEFT JOIN streak s ON s.registration_id = b.registration_id
  ORDER BY b.rank
  LIMIT GREATEST(p_limit, 1);
$$;

CREATE OR REPLACE FUNCTION public_team_leaderboard(p_limit integer DEFAULT 100)
RETURNS TABLE(rank integer, team_id uuid, name text, tag text, logo text, wins bigint, losses bigint, played bigint)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH mp AS (
    SELECT r.team_id, m.id AS match_id, m.winner_registration_id, r.id AS registration_id
    FROM match_participants p
    JOIN matches m ON m.id = p.match_id
    JOIN stages s ON s.id = m.stage_id
    JOIN tournaments tr ON tr.id = s.tournament_id
    JOIN registrations r ON r.id = p.registration_id
    WHERE m.status = 'completed' AND r.team_id IS NOT NULL AND NOT COALESCE(tr.is_test, false)
  ),
  per AS (
    SELECT team_id,
           count(DISTINCT match_id) AS played,
           count(DISTINCT match_id) FILTER (WHERE winner_registration_id = registration_id) AS wins
    FROM mp GROUP BY team_id
  )
  SELECT (row_number() OVER (ORDER BY per.wins DESC, per.played ASC, t.name))::integer AS rank,
         t.id, t.name, t.tag, t.logo_url, per.wins, (per.played - per.wins) AS losses, per.played
  FROM per JOIN teams t ON t.id = per.team_id
  ORDER BY per.wins DESC, per.played ASC, t.name
  LIMIT GREATEST(p_limit, 1);
$$;

REVOKE ALL ON FUNCTION public_player_leaderboard(text, integer), public_team_leaderboard(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public_player_leaderboard(text, integer), public_team_leaderboard(integer) TO anon, authenticated;
