-- 0043: the grand final must take the winners-bracket champion in slot 1 and the
-- losers-bracket champion in slot 2. Before this, both champions advanced into the
-- same slot and one of them overwrote the other, so the final could not start.

CREATE OR REPLACE FUNCTION admin_save_team_match_de(p_match_id uuid, p_score_a integer, p_score_b integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  m matches%ROWTYPE; v_stage stages%ROWTYPE;
  v_win uuid; v_lose uuid;
  v_target uuid; v_target_round integer; v_target_bracket text; v_slot integer;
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
    SELECT round_number, bracket INTO v_target_round, v_target_bracket FROM matches WHERE id = m.next_match_id;
    IF v_target_bracket = 'final' THEN
      v_slot := CASE WHEN m.bracket = 'winners' THEN 1 ELSE 2 END;
    ELSIF m.bracket = 'losers' AND v_target_round % 2 = 0 THEN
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

GRANT EXECUTE ON FUNCTION admin_save_team_match_de(uuid, integer, integer) TO authenticated;
