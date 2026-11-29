-- 0048: match length for the last two rounds of a bracket.
-- The semi-final and the final of a 1v1 (or Sniper 1v1) bracket can be BO1 or BO3.
-- Everything else in the stage stays BO1. A BO3 score is maps won: 2-0 or 2-1.
-- Nothing is stored per match: the length is read from the stage and the match's position,
-- so seeding, reseeding and the deciding game of a double elimination all follow it.

ALTER TABLE stages ADD COLUMN IF NOT EXISTS semi_best_of integer NOT NULL DEFAULT 1;
ALTER TABLE stages ADD COLUMN IF NOT EXISTS final_best_of integer NOT NULL DEFAULT 1;
ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_semi_best_of_check;
ALTER TABLE stages ADD CONSTRAINT stages_semi_best_of_check CHECK (semi_best_of IN (1, 3));
ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_final_best_of_check;
ALTER TABLE stages ADD CONSTRAINT stages_final_best_of_check CHECK (final_best_of IN (1, 3));

-- How long the match is: 1 or 3.
-- Single elimination: last round is the final, the round before it is the semi-final.
-- Double elimination: the 'final' bracket is the grand final (and its deciding game);
-- the last winners round and the last losers round are the two semi-finals feeding it.
CREATE OR REPLACE FUNCTION _bracket_best_of(p_stage_id uuid, p_round integer, p_bracket text) RETURNS integer
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE v_fmt text; v_semi integer; v_fin integer; v_max integer;
BEGIN
  SELECT format, semi_best_of, final_best_of INTO v_fmt, v_semi, v_fin FROM stages WHERE id = p_stage_id;
  IF v_fmt IS NULL OR v_fmt NOT IN ('single_elim', 'double_elim') THEN RETURN 1; END IF;
  IF p_bracket = 'final' THEN RETURN v_fin; END IF;
  IF p_bracket IN ('winners', 'losers') THEN
    SELECT max(round_number) INTO v_max FROM matches WHERE stage_id = p_stage_id AND bracket = p_bracket;
    IF p_round = v_max THEN RETURN v_semi; END IF;
    RETURN 1;
  END IF;
  SELECT max(round_number) INTO v_max FROM matches WHERE stage_id = p_stage_id AND bracket IS NULL;
  IF p_round = v_max THEN RETURN v_fin; END IF;
  IF v_max > 1 AND p_round = v_max - 1 THEN RETURN v_semi; END IF;
  RETURN 1;
END $$;
REVOKE ALL ON FUNCTION _bracket_best_of(uuid, integer, text) FROM PUBLIC;

-- Choose BO1 or BO3 for the semi-final and for the final of a bracket stage.
CREATE OR REPLACE FUNCTION admin_set_bracket_best_of(p_stage_id uuid, p_semi integer, p_final integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_s stages%ROWTYPE;
BEGIN
  SELECT * INTO v_s FROM stages WHERE id = p_stage_id;
  IF v_s.id IS NULL THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF auth.uid() IS NULL OR NOT is_tournament_staff(v_s.tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF v_s.format NOT IN ('single_elim', 'double_elim') THEN RAISE EXCEPTION 'NOT_A_BRACKET_STAGE'; END IF;
  IF COALESCE(p_semi, 1) NOT IN (1, 3) OR COALESCE(p_final, 1) NOT IN (1, 3) THEN RAISE EXCEPTION 'BAD_BEST_OF'; END IF;
  UPDATE stages SET semi_best_of = COALESCE(p_semi, 1), final_best_of = COALESCE(p_final, 1) WHERE id = p_stage_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'stage_best_of', 'stage', p_stage_id,
          jsonb_build_object('semi', v_s.semi_best_of, 'final', v_s.final_best_of),
          jsonb_build_object('semi', COALESCE(p_semi, 1), 'final', COALESCE(p_final, 1)));
  RETURN jsonb_build_object('stage_id', p_stage_id, 'semi_best_of', COALESCE(p_semi, 1), 'final_best_of', COALESCE(p_final, 1));
END $$;
GRANT EXECUTE ON FUNCTION admin_set_bracket_best_of(uuid, integer, integer) TO authenticated;

-- Single elimination: same as 0014, plus the BO3 score rule.
CREATE OR REPLACE FUNCTION admin_save_team_match(p_match_id uuid, p_score_a integer, p_score_b integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE m matches%ROWTYPE; v_tid uuid; v_a uuid; v_b uuid; v_w uuid; v_old uuid; v_best integer;
BEGIN
  SELECT * INTO m FROM matches WHERE id = p_match_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MATCH_NOT_FOUND'; END IF;
  SELECT tournament_id INTO v_tid FROM stages WHERE id = m.stage_id;
  IF NOT is_tournament_staff(v_tid, ARRAY['tournament_manager','referee']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_score_a IS NULL OR p_score_b IS NULL OR p_score_a < 0 OR p_score_b < 0 THEN RAISE EXCEPTION 'BAD_SCORE'; END IF;
  IF p_score_a = p_score_b THEN RAISE EXCEPTION 'NO_DRAWS'; END IF;
  v_best := _bracket_best_of(m.stage_id, m.round_number, m.bracket);
  IF v_best = 3 AND (p_score_a > 2 OR p_score_b > 2 OR greatest(p_score_a, p_score_b) <> 2) THEN RAISE EXCEPTION 'BO3_SCORE'; END IF;
  SELECT registration_id INTO v_a FROM match_participants WHERE match_id = p_match_id AND slot_number = 1;
  SELECT registration_id INTO v_b FROM match_participants WHERE match_id = p_match_id AND slot_number = 2;
  IF v_a IS NULL OR v_b IS NULL THEN RAISE EXCEPTION 'WAITING_FOR_TEAMS'; END IF;
  IF m.next_match_id IS NOT NULL AND (SELECT status FROM matches WHERE id = m.next_match_id) = 'completed' THEN
    RAISE EXCEPTION 'RESULT_LOCKED';
  END IF;
  v_old := m.winner_registration_id;
  v_w := CASE WHEN p_score_a > p_score_b THEN v_a ELSE v_b END;
  UPDATE matches SET score_a = p_score_a, score_b = p_score_b WHERE id = p_match_id;
  PERFORM _bracket_advance(p_match_id, v_w);
  RETURN jsonb_build_object('winner', v_w, 'changed', v_old IS DISTINCT FROM v_w, 'best_of', v_best);
END $$;

-- Double elimination: same as 0043, plus the BO3 score rule.
CREATE OR REPLACE FUNCTION admin_save_team_match_de(p_match_id uuid, p_score_a integer, p_score_b integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  m matches%ROWTYPE; v_stage stages%ROWTYPE;
  v_win uuid; v_lose uuid;
  v_target uuid; v_target_round integer; v_target_bracket text; v_slot integer;
  v_reset uuid; v_a uuid; v_b uuid; v_best integer;
BEGIN
  IF p_score_a IS NULL OR p_score_b IS NULL OR p_score_a < 0 OR p_score_b < 0 THEN RAISE EXCEPTION 'BAD_SCORE'; END IF;
  IF p_score_a = p_score_b THEN RAISE EXCEPTION 'NO_DRAWS'; END IF;
  SELECT * INTO m FROM matches WHERE id = p_match_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'MATCH_NOT_FOUND'; END IF;
  SELECT * INTO v_stage FROM stages WHERE id = m.stage_id;
  IF NOT is_tournament_staff(v_stage.tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  v_best := _bracket_best_of(m.stage_id, m.round_number, m.bracket);
  IF v_best = 3 AND (p_score_a > 2 OR p_score_b > 2 OR greatest(p_score_a, p_score_b) <> 2) THEN RAISE EXCEPTION 'BO3_SCORE'; END IF;

  SELECT registration_id INTO v_a FROM match_participants WHERE match_id = p_match_id AND slot_number = 1;
  SELECT registration_id INTO v_b FROM match_participants WHERE match_id = p_match_id AND slot_number = 2;
  IF v_a IS NULL OR v_b IS NULL THEN RAISE EXCEPTION 'WAITING_FOR_TEAMS'; END IF;
  v_win := CASE WHEN p_score_a > p_score_b THEN v_a ELSE v_b END;
  v_lose := CASE WHEN p_score_a > p_score_b THEN v_b ELSE v_a END;

  UPDATE matches SET score_a = p_score_a, score_b = p_score_b, winner_registration_id = v_win, status = 'completed' WHERE id = p_match_id;

  IF m.bracket = 'final' AND NOT m.is_reset THEN
    IF v_win = v_b THEN
      -- the losers-bracket side won the first final: play the deciding game
      INSERT INTO matches (stage_id, bracket, round_number, match_number, is_reset)
        VALUES (m.stage_id, 'final', m.round_number, m.match_number + 1, true) RETURNING id INTO v_reset;
      INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_reset, v_a, 1), (v_reset, v_b, 2);
      UPDATE matches SET next_match_id = v_reset WHERE id = m.id;
      RETURN jsonb_build_object('reset', v_reset, 'best_of', v_best);
    END IF;
    UPDATE stages SET status = 'completed' WHERE id = m.stage_id;
    RETURN jsonb_build_object('champion', v_win, 'best_of', v_best);
  END IF;

  IF m.bracket = 'final' AND m.is_reset THEN
    UPDATE stages SET status = 'completed' WHERE id = m.stage_id;
    RETURN jsonb_build_object('champion', v_win, 'best_of', v_best);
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

  RETURN jsonb_build_object('winner', v_win, 'loser', v_lose, 'best_of', v_best);
END $$;

GRANT EXECUTE ON FUNCTION admin_save_team_match(uuid, integer, integer), admin_save_team_match_de(uuid, integer, integer) TO authenticated;
