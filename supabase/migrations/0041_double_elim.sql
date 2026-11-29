-- 0041: Double elimination for SD teams.
-- Builds a winners bracket, a losers bracket and a grand final; every losers-bracket match
-- knows where the loser of its winners-bracket counterpart drops in. A second loss ends a team.
-- The deciding game (reset final) is created only when the losers-bracket team wins the grand final.

CREATE OR REPLACE FUNCTION admin_seed_double_elim(p_tournament_id uuid, p_stage_order integer DEFAULT 1) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_stage stages%ROWTYPE;
  v_regs uuid[]; v_n integer; v_size integer := 1; v_k integer := 0;
  v_order integer[] := ARRAY[1]; v_new integer[]; x integer;
  r integer; j integer; i integer; cnt integer; v_m uuid; v_a uuid; v_b uuid; v_tm uuid;
  v_lb_rounds integer;
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v_stage FROM stages WHERE tournament_id = p_tournament_id AND stage_order = p_stage_order;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF EXISTS (SELECT 1 FROM matches mm WHERE mm.stage_id = v_stage.id AND mm.status = 'completed') THEN
    RAISE EXCEPTION 'STAGE_HAS_RESULTS';
  END IF;
  SELECT array_agg(id ORDER BY COALESCE(seed, 2147483647), created_at) INTO v_regs
    FROM registrations WHERE tournament_id = p_tournament_id AND status = 'checked_in' AND team_id IS NOT NULL;
  v_n := COALESCE(array_length(v_regs, 1), 0);
  IF v_n < 2 THEN RAISE EXCEPTION 'NEED_AT_LEAST_2_TEAMS'; END IF;
  WHILE v_size < v_n LOOP v_size := v_size * 2; v_k := v_k + 1; END LOOP;
  IF v_k < 2 THEN RAISE EXCEPTION 'NEED_AT_LEAST_4_TEAMS_FOR_DOUBLE'; END IF;

  DELETE FROM matches WHERE stage_id = v_stage.id;

  CREATE TEMP TABLE IF NOT EXISTS _de (side text, rnd integer, num integer, id uuid, PRIMARY KEY (side, rnd, num)) ON COMMIT DROP;
  DELETE FROM _de;

  -- winners bracket
  FOR r IN 1..v_k LOOP
    cnt := v_size >> r;
    FOR i IN 1..cnt LOOP
      INSERT INTO matches (stage_id, bracket, round_number, match_number) VALUES (v_stage.id, 'winners', r, i) RETURNING id INTO v_m;
      INSERT INTO _de VALUES ('winners', r, i, v_m);
    END LOOP;
  END LOOP;

  -- losers bracket: rounds alternate pairing rounds (odd) and drops from the winners bracket (even)
  v_lb_rounds := 2 * v_k - 2;
  FOR j IN 1..v_lb_rounds LOOP
    IF j = 1 THEN
      cnt := v_size / 4;
    ELSIF j % 2 = 0 THEN
      cnt := v_size >> ((j / 2) + 1);
    ELSE
      cnt := v_size >> ((j + 3) / 2);
    END IF;
    IF cnt < 1 THEN cnt := 1; END IF;
    FOR i IN 1..cnt LOOP
      INSERT INTO matches (stage_id, bracket, round_number, match_number) VALUES (v_stage.id, 'losers', j, i) RETURNING id INTO v_m;
      INSERT INTO _de VALUES ('losers', j, i, v_m);
    END LOOP;
  END LOOP;

  -- grand final
  INSERT INTO matches (stage_id, bracket, round_number, match_number) VALUES (v_stage.id, 'final', 1, 1) RETURNING id INTO v_m;
  INSERT INTO _de VALUES ('final', 1, 1, v_m);

  -- winners bracket links: winner goes up, loser drops into the losers bracket
  FOR r IN 1..v_k LOOP
    cnt := v_size >> r;
    FOR i IN 1..cnt LOOP
      SELECT id INTO v_m FROM _de WHERE side = 'winners' AND rnd = r AND num = i;
      IF r < v_k THEN
        SELECT id INTO v_tm FROM _de WHERE side = 'winners' AND rnd = r + 1 AND num = ((i - 1) / 2) + 1;
        UPDATE matches SET next_match_id = v_tm WHERE id = v_m;
      ELSE
        SELECT id INTO v_tm FROM _de WHERE side = 'final' AND rnd = 1 AND num = 1;
        UPDATE matches SET next_match_id = v_tm WHERE id = v_m;
      END IF;
      IF r = 1 THEN
        SELECT id INTO v_tm FROM _de WHERE side = 'losers' AND rnd = 1 AND num = ((i - 1) / 2) + 1;
      ELSE
        SELECT id INTO v_tm FROM _de WHERE side = 'losers' AND rnd = 2 * r - 2 AND num = i;
      END IF;
      UPDATE matches SET loser_next_match_id = v_tm WHERE id = v_m;
    END LOOP;
  END LOOP;

  -- losers bracket links
  FOR j IN 1..v_lb_rounds LOOP
    SELECT count(*) INTO cnt FROM _de WHERE side = 'losers' AND rnd = j;
    FOR i IN 1..cnt LOOP
      SELECT id INTO v_m FROM _de WHERE side = 'losers' AND rnd = j AND num = i;
      IF j < v_lb_rounds THEN
        IF (j + 1) % 2 = 0 THEN
          SELECT id INTO v_tm FROM _de WHERE side = 'losers' AND rnd = j + 1 AND num = i;
        ELSE
          SELECT id INTO v_tm FROM _de WHERE side = 'losers' AND rnd = j + 1 AND num = ((i - 1) / 2) + 1;
        END IF;
      ELSE
        SELECT id INTO v_tm FROM _de WHERE side = 'final' AND rnd = 1 AND num = 1;
      END IF;
      UPDATE matches SET next_match_id = v_tm WHERE id = v_m;
    END LOOP;
  END LOOP;

  -- standard seeding order (1 v size, 2 v size-1, ...) and round 1 participants, byes advance
  WHILE array_length(v_order, 1) < v_size LOOP
    v_new := ARRAY[]::integer[];
    FOREACH x IN ARRAY v_order LOOP v_new := v_new || x || (2 * array_length(v_order, 1) + 1 - x); END LOOP;
    v_order := v_new;
  END LOOP;
  FOR i IN 1..(v_size / 2) LOOP
    SELECT id INTO v_m FROM _de WHERE side = 'winners' AND rnd = 1 AND num = i;
    x := v_order[2 * i - 1]; v_a := CASE WHEN x <= v_n THEN v_regs[x] END;
    x := v_order[2 * i];     v_b := CASE WHEN x <= v_n THEN v_regs[x] END;
    IF v_a IS NOT NULL THEN INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_m, v_a, 1); END IF;
    IF v_b IS NOT NULL THEN INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_m, v_b, 2); END IF;
    IF v_a IS NOT NULL AND v_b IS NULL THEN PERFORM _bracket_advance(v_m, v_a); END IF;
  END LOOP;

  UPDATE stages SET status = 'active' WHERE id = v_stage.id;
  RETURN jsonb_build_object('teams', v_n, 'winners_rounds', v_k, 'losers_rounds', v_lb_rounds, 'byes', v_size - v_n);
END $$;

-- Save a team match in either bracket and move the winner up and the loser across.
CREATE OR REPLACE FUNCTION admin_save_team_match_de(p_match_id uuid, p_score_a integer, p_score_b integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  m matches%ROWTYPE; v_stage stages%ROWTYPE;
  v_win uuid; v_lose uuid; v_other uuid;
  v_target uuid; v_target_round integer; v_slot integer;
  v_reset uuid; v_a uuid; v_b uuid;
BEGIN
  IF p_score_a IS NULL OR p_score_b IS NULL OR p_score_a < 0 OR p_score_b < 0 THEN RAISE EXCEPTION 'BAD_SCORE'; END IF;
  IF p_score_a = p_score_b THEN RAISE EXCEPTION 'NO_DRAWS'; END IF;
  SELECT * INTO m FROM matches WHERE id = p_match_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MATCH_NOT_FOUND'; END IF;
  SELECT * INTO v_stage FROM stages WHERE id = m.stage_id;
  IF NOT is_tournament_staff(v_stage.tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

  SELECT registration_id INTO v_a FROM match_participants WHERE match_id = p_match_id AND slot_number = 1;
  SELECT registration_id INTO v_b FROM match_participants WHERE match_id = p_match_id AND slot_number = 2;
  IF v_a IS NULL OR v_b IS NULL THEN RAISE EXCEPTION 'WAITING_FOR_TEAMS'; END IF;
  v_win := CASE WHEN p_score_a > p_score_b THEN v_a ELSE v_b END;
  v_lose := CASE WHEN p_score_a > p_score_b THEN v_b ELSE v_a END;

  UPDATE matches SET score_a = p_score_a, score_b = p_score_b, winner_registration_id = v_win, status = 'completed' WHERE id = p_match_id;

  IF m.bracket = 'final' AND NOT m.is_reset THEN
    IF v_win = v_b THEN
      -- the losers-bracket team won the first final: play the deciding game
      INSERT INTO matches (stage_id, bracket, round_number, match_number, is_reset)
        VALUES (m.stage_id, 'final', m.round_number, m.match_number + 1, true) RETURNING id INTO v_reset;
      INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_reset, v_a, 1), (v_reset, v_b, 2);
      UPDATE matches SET next_match_id = v_reset WHERE id = m.id;
      RETURN jsonb_build_object('reset', v_reset);
    END IF;
    UPDATE stages SET status = 'completed' WHERE id = m.stage_id;
    RETURN jsonb_build_object('champion', v_win);
  END IF;

  IF m.bracket = 'final' AND m.is_reset THEN
    UPDATE stages SET status = 'completed' WHERE id = m.stage_id;
    RETURN jsonb_build_object('champion', v_win);
  END IF;

  -- winner moves on
  IF m.next_match_id IS NOT NULL THEN
    SELECT round_number INTO v_target_round FROM matches WHERE id = m.next_match_id;
    IF m.bracket = 'losers' AND v_target_round % 2 = 0 THEN
      v_slot := 1;
    ELSE
      v_slot := ((m.match_number - 1) % 2) + 1;
    END IF;
    DELETE FROM match_participants WHERE match_id = m.next_match_id AND slot_number = v_slot;
    INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (m.next_match_id, v_win, v_slot);
  END IF;

  -- loser drops across (winners bracket only; a second loss in the losers bracket ends the run)
  IF m.loser_next_match_id IS NOT NULL THEN
    SELECT round_number INTO v_target_round FROM matches WHERE id = m.loser_next_match_id;
    IF v_target_round % 2 = 1 THEN
      v_slot := ((m.match_number - 1) % 2) + 1;
    ELSE
      v_slot := 2;
    END IF;
    DELETE FROM match_participants WHERE match_id = m.loser_next_match_id AND slot_number = v_slot;
    INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (m.loser_next_match_id, v_lose, v_slot);
  END IF;

  RETURN jsonb_build_object('winner', v_win, 'loser', v_lose);
END $$;

GRANT EXECUTE ON FUNCTION admin_seed_double_elim(uuid, integer), admin_save_team_match_de(uuid, integer, integer) TO authenticated;
