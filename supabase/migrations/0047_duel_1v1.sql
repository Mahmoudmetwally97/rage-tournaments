-- 0047: 1v1 duels. A duel stage is an ordinary single/double elimination bracket whose
-- participants are individual players instead of teams, with a Sniper variant for sniper-only duels.
-- The bracket code is the same one the team tournaments use; only who fills the slots changes.

ALTER TABLE stages ADD COLUMN IF NOT EXISTS stage_variant text NOT NULL DEFAULT 'standard';
ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_variant_check;
ALTER TABLE stages ADD CONSTRAINT stages_variant_check CHECK (stage_variant IN ('standard', 'sniper'));

-- Create a stage with a chosen format and variant, so a 1v1 stage can be created in one step.
DROP FUNCTION IF EXISTS admin_create_stage(uuid, text, text, integer);
CREATE OR REPLACE FUNCTION admin_create_stage(
  p_tournament_id uuid, p_name_ar text, p_name_en text,
  p_qualify_count integer DEFAULT 1, p_format text DEFAULT 'ffa', p_variant text DEFAULT 'standard'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_order integer; v_id uuid; v_mode text; v_variant text;
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF length(trim(p_name_en)) < 1 OR length(trim(p_name_ar)) < 1 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF p_format NOT IN ('ffa', 'points', 'groups', 'knockout', 'single_elim', 'double_elim') THEN RAISE EXCEPTION 'BAD_FORMAT'; END IF;
  SELECT CASE WHEN competition_type = 'team' THEN 'team' ELSE 'solo' END INTO v_mode FROM tournaments WHERE id = p_tournament_id;
  IF v_mode IS NULL THEN RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND'; END IF;
  -- the sniper variant only means something for a 1v1 bracket
  v_variant := CASE WHEN p_format IN ('single_elim', 'double_elim') AND p_variant = 'sniper' THEN 'sniper' ELSE 'standard' END;
  SELECT COALESCE(max(stage_order), 0) + 1 INTO v_order FROM stages WHERE tournament_id = p_tournament_id;
  INSERT INTO stages (tournament_id, stage_order, name_ar, name_en, format, participant_mode, qualify_count, advance_rule, stage_variant)
  VALUES (p_tournament_id, v_order, trim(p_name_ar), trim(p_name_en), p_format, v_mode, GREATEST(p_qualify_count, 1), 'top_n_overall', v_variant)
  RETURNING id INTO v_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, after_state)
  VALUES (auth.uid(), 'stage_create', 'stage', v_id, jsonb_build_object('format', p_format, 'variant', v_variant, 'mode', v_mode));
  RETURN jsonb_build_object('stage_id', v_id, 'stage_order', v_order, 'format', p_format, 'variant', v_variant);
END $$;
GRANT EXECUTE ON FUNCTION admin_create_stage(uuid, text, text, integer, text, text) TO authenticated;

-- Set or clear the sniper variant on a duel stage.
CREATE OR REPLACE FUNCTION admin_set_stage_variant(p_stage_id uuid, p_variant text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_s stages%ROWTYPE;
BEGIN
  SELECT * INTO v_s FROM stages WHERE id = p_stage_id;
  IF v_s.id IS NULL THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF auth.uid() IS NULL OR NOT is_tournament_staff(v_s.tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_variant NOT IN ('standard', 'sniper') THEN RAISE EXCEPTION 'BAD_VARIANT'; END IF;
  IF v_s.format NOT IN ('single_elim', 'double_elim') THEN RAISE EXCEPTION 'NOT_A_BRACKET_STAGE'; END IF;
  UPDATE stages SET stage_variant = p_variant WHERE id = p_stage_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'stage_variant', 'stage', p_stage_id, jsonb_build_object('variant', v_s.stage_variant), jsonb_build_object('variant', p_variant));
  RETURN jsonb_build_object('stage_id', p_stage_id, 'variant', p_variant);
END $$;
GRANT EXECUTE ON FUNCTION admin_set_stage_variant(uuid, text) TO authenticated;

-- Single elimination: the slots are filled from the stage's own participant mode,
-- so the same function seeds a team bracket or a 1v1 duel.
CREATE OR REPLACE FUNCTION admin_seed_bracket(p_tournament_id uuid, p_stage_order integer DEFAULT 1) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_stage stages%ROWTYPE; v_regs uuid[]; v_n integer; v_size integer := 1; v_rounds integer := 0;
  v_order integer[] := ARRAY[1]; v_new integer[]; x integer; r integer; k integer;
  v_ids uuid[][]; v_mid uuid[]; v_prev uuid[]; v_a uuid; v_b uuid; v_m uuid;
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v_stage FROM stages WHERE tournament_id = p_tournament_id AND stage_order = p_stage_order;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF EXISTS (SELECT 1 FROM matches mm WHERE mm.stage_id = v_stage.id AND mm.status = 'completed') THEN
    RAISE EXCEPTION 'STAGE_HAS_RESULTS';
  END IF;
  SELECT array_agg(id ORDER BY COALESCE(seed, 2147483647), created_at) INTO v_regs
    FROM registrations
   WHERE tournament_id = p_tournament_id AND status = 'checked_in'
     AND (CASE WHEN v_stage.participant_mode = 'team' THEN team_id IS NOT NULL ELSE team_id IS NULL END);
  v_n := COALESCE(array_length(v_regs,1),0);
  IF v_n < 2 THEN
    RAISE EXCEPTION '%', CASE WHEN v_stage.participant_mode = 'team' THEN 'NEED_AT_LEAST_2_TEAMS' ELSE 'NEED_AT_LEAST_2_PLAYERS' END;
  END IF;
  WHILE v_size < v_n LOOP v_size := v_size * 2; v_rounds := v_rounds + 1; END LOOP;
  DELETE FROM matches WHERE stage_id = v_stage.id;
  WHILE array_length(v_order,1) < v_size LOOP
    v_new := ARRAY[]::integer[];
    FOREACH x IN ARRAY v_order LOOP v_new := v_new || x || (2 * array_length(v_order,1) + 1 - x); END LOOP;
    v_order := v_new;
  END LOOP;
  v_prev := ARRAY[]::uuid[];
  FOR r IN REVERSE v_rounds..1 LOOP
    v_mid := ARRAY[]::uuid[];
    FOR k IN 1..(v_size / (2 ^ r)::integer) LOOP
      INSERT INTO matches (stage_id, round_number, match_number, next_match_id)
      VALUES (v_stage.id, r, k, CASE WHEN r = v_rounds THEN NULL ELSE v_prev[(k + 1) / 2] END) RETURNING id INTO v_m;
      v_mid := v_mid || v_m;
    END LOOP;
    v_prev := v_mid;
  END LOOP;
  FOR k IN 1..(v_size / 2) LOOP
    SELECT id INTO v_m FROM matches WHERE stage_id = v_stage.id AND round_number = 1 AND match_number = k;
    x := v_order[2*k-1]; v_a := CASE WHEN x <= v_n THEN v_regs[x] END;
    x := v_order[2*k];   v_b := CASE WHEN x <= v_n THEN v_regs[x] END;
    IF v_a IS NOT NULL THEN INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_m, v_a, 1); END IF;
    IF v_b IS NOT NULL THEN INSERT INTO match_participants (match_id, registration_id, slot_number) VALUES (v_m, v_b, 2); END IF;
    IF v_a IS NOT NULL AND v_b IS NULL THEN PERFORM _bracket_advance(v_m, v_a); END IF;
  END LOOP;
  UPDATE stages SET status = 'active' WHERE id = v_stage.id;
  RETURN jsonb_build_object('entries', v_n, 'rounds', v_rounds, 'byes', v_size - v_n,
                            'mode', v_stage.participant_mode, 'variant', v_stage.stage_variant);
END $$;

-- Double elimination: same treatment, participants come from the stage's participant mode.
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
    FROM registrations
   WHERE tournament_id = p_tournament_id AND status = 'checked_in'
     AND (CASE WHEN v_stage.participant_mode = 'team' THEN team_id IS NOT NULL ELSE team_id IS NULL END);
  v_n := COALESCE(array_length(v_regs, 1), 0);
  IF v_n < 2 THEN
    RAISE EXCEPTION '%', CASE WHEN v_stage.participant_mode = 'team' THEN 'NEED_AT_LEAST_2_TEAMS' ELSE 'NEED_AT_LEAST_2_PLAYERS' END;
  END IF;
  WHILE v_size < v_n LOOP v_size := v_size * 2; v_k := v_k + 1; END LOOP;
  IF v_k < 2 THEN
    RAISE EXCEPTION '%', CASE WHEN v_stage.participant_mode = 'team' THEN 'NEED_AT_LEAST_4_TEAMS_FOR_DOUBLE' ELSE 'NEED_AT_LEAST_4_PLAYERS_FOR_DOUBLE' END;
  END IF;

  DELETE FROM matches WHERE stage_id = v_stage.id;

  CREATE TEMP TABLE IF NOT EXISTS _de (side text, rnd integer, num integer, id uuid, PRIMARY KEY (side, rnd, num)) ON COMMIT DROP;
  TRUNCATE _de;

  FOR r IN 1..v_k LOOP
    cnt := v_size >> r;
    FOR i IN 1..cnt LOOP
      INSERT INTO matches (stage_id, bracket, round_number, match_number) VALUES (v_stage.id, 'winners', r, i) RETURNING id INTO v_m;
      INSERT INTO _de VALUES ('winners', r, i, v_m);
    END LOOP;
  END LOOP;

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

  INSERT INTO matches (stage_id, bracket, round_number, match_number) VALUES (v_stage.id, 'final', 1, 1) RETURNING id INTO v_m;
  INSERT INTO _de VALUES ('final', 1, 1, v_m);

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
  RETURN jsonb_build_object('entries', v_n, 'winners_rounds', v_k, 'losers_rounds', v_lb_rounds, 'byes', v_size - v_n,
                            'mode', v_stage.participant_mode, 'variant', v_stage.stage_variant);
END $$;

GRANT EXECUTE ON FUNCTION admin_seed_bracket(uuid, integer), admin_seed_double_elim(uuid, integer) TO authenticated;
