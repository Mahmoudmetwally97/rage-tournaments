-- 0045: two integrity fixes from the code review.
-- 1) admin_save_match_results refuses to close a match unless every participant has a result,
--    and refuses duplicate placements.
-- 2) the random group draw keeps a seed on the stage and shuffles from it, so a draw can be
--    reproduced instead of being lost.

ALTER TABLE stages ADD COLUMN IF NOT EXISTS draw_seed bigint;

CREATE OR REPLACE FUNCTION admin_seed_stage(p_tournament_id uuid, p_stage_order integer DEFAULT 1, p_groups integer DEFAULT NULL, p_mode text DEFAULT 'balanced') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_t tournaments%ROWTYPE; v_stage stages%ROWTYPE; v_rooms integer; v_n integer;
  v_rounds integer; r record; g uuid; m uuid; i integer; rd integer;
  v_groups uuid[] := ARRAY[]::uuid[]; v_regs uuid[]; v_seed bigint;
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v_t FROM tournaments WHERE id = p_tournament_id;
  SELECT * INTO v_stage FROM stages WHERE tournament_id = p_tournament_id AND stage_order = p_stage_order;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF EXISTS (SELECT 1 FROM matches mm WHERE mm.stage_id = v_stage.id AND mm.status = 'completed') THEN
    RAISE EXCEPTION 'STAGE_HAS_RESULTS';
  END IF;
  IF p_stage_order = 1 THEN
    SELECT array_agg(id ORDER BY COALESCE(seed, 2147483647), created_at) INTO v_regs
      FROM registrations WHERE tournament_id = p_tournament_id AND status = 'checked_in';
  ELSE
    SELECT array_agg(sq.registration_id ORDER BY sq.rank_position) INTO v_regs
      FROM stage_qualifications sq WHERE sq.to_stage_id = v_stage.id;
  END IF;
  v_n := COALESCE(array_length(v_regs,1), 0);
  IF v_n < 1 THEN RAISE EXCEPTION 'NO_PLAYERS_FOR_STAGE'; END IF;
  DELETE FROM matches WHERE stage_id = v_stage.id;
  DELETE FROM groups WHERE stage_id = v_stage.id;
  IF p_mode = 'random' THEN
    -- a saved seed makes the draw reproducible; reuse the stage's seed unless it has none yet
    v_seed := COALESCE(v_stage.draw_seed, (floor(random() * 2147483646)::bigint + 1));
    IF v_stage.draw_seed IS NULL THEN UPDATE stages SET draw_seed = v_seed WHERE id = v_stage.id; END IF;
    SELECT array_agg(x ORDER BY md5(v_seed::text || ':' || x::text)) INTO v_regs FROM unnest(v_regs) AS x;
  END IF;
  v_rooms := ceil(v_n::numeric / v_t.room_size);
  IF p_groups IS NOT NULL AND p_groups > 0 THEN
    IF p_groups > v_n THEN RAISE EXCEPTION 'TOO_MANY_GROUPS'; END IF;
    IF ceil(v_n::numeric / p_groups) > v_t.room_size THEN RAISE EXCEPTION 'GROUP_TOO_BIG'; END IF;
    v_rooms := p_groups;
  END IF;
  SELECT COALESCE(max(round_count),1) INTO v_rounds FROM tournament_scoring_rules
    WHERE tournament_id = p_tournament_id AND is_active;
  FOR i IN 1..v_rooms LOOP
    INSERT INTO groups (stage_id, name, group_order) VALUES (v_stage.id, 'Room ' || i, i) RETURNING id INTO g;
    v_groups := v_groups || g;
    FOR rd IN 1..v_rounds LOOP
      INSERT INTO matches (stage_id, group_id, round_number, match_number) VALUES (v_stage.id, g, rd, i) RETURNING id INTO m;
    END LOOP;
  END LOOP;
  FOR i IN 0..v_n-1 LOOP
    DECLARE pos integer := i % (2 * v_rooms); idx integer;
    BEGIN
      idx := CASE WHEN pos < v_rooms THEN pos ELSE 2 * v_rooms - 1 - pos END;
      INSERT INTO group_participants (group_id, registration_id, seed_in_group) VALUES (v_groups[idx + 1], v_regs[i+1], i / v_rooms + 1);
      INSERT INTO match_participants (match_id, registration_id, slot_number)
        SELECT mm.id, v_regs[i+1], i / v_rooms + 1 FROM matches mm WHERE mm.group_id = v_groups[idx + 1];
    END;
  END LOOP;
  UPDATE stages SET status = 'active' WHERE id = v_stage.id;
  RETURN jsonb_build_object('rooms', v_rooms, 'players', v_n, 'rounds', v_rounds);
END $$;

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
  IF v_count = 0 THEN RAISE EXCEPTION 'NO_RESULT_ROWS'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_rows) rr GROUP BY (rr->>'rank') HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'DUPLICATE_RANK';
  END IF;
  IF (SELECT count(*) FROM match_participants WHERE match_id = p_match_id) <>
     (SELECT count(*) FROM match_results WHERE match_id = p_match_id AND is_current) THEN
    RAISE EXCEPTION 'INCOMPLETE_RESULTS';
  END IF;
  UPDATE matches SET status = 'completed' WHERE id = p_match_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'match_results_save', 'match', p_match_id, jsonb_build_object('status', v_prev), jsonb_build_object('rows', v_count));
  RETURN jsonb_build_object('saved', v_count);
END $$;

