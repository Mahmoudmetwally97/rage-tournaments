-- 0034: "Total N" fills from the best remaining players when a group is short, and no-shows (no approved result) never qualify. Everyone with a result qualifies if there are <= N of them.
CREATE OR REPLACE FUNCTION admin_advance_stage(p_tournament_id uuid, p_from_order integer, p_top_n integer, p_rule text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_from stages%ROWTYPE; v_to stages%ROWTYPE; v_cnt integer; v_rule text; v_g integer; v_base integer; v_players integer;
BEGIN
  IF NOT is_tournament_staff(p_tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_top_n < 1 THEN RAISE EXCEPTION 'BAD_TOP_N'; END IF;
  SELECT * INTO v_from FROM stages WHERE tournament_id = p_tournament_id AND stage_order = p_from_order;
  IF NOT FOUND THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  SELECT * INTO v_to FROM stages WHERE tournament_id = p_tournament_id AND stage_order = p_from_order + 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_NEXT_STAGE'; END IF;
  IF NOT EXISTS (SELECT 1 FROM matches WHERE stage_id = v_from.id) THEN RAISE EXCEPTION 'STAGE_NOT_SEEDED'; END IF;
  IF EXISTS (SELECT 1 FROM matches WHERE stage_id = v_from.id AND status <> 'completed') THEN RAISE EXCEPTION 'STAGE_NOT_FINISHED'; END IF;
  IF EXISTS (SELECT 1 FROM matches WHERE stage_id = v_to.id AND status = 'completed') THEN RAISE EXCEPTION 'NEXT_STAGE_HAS_RESULTS'; END IF;
  v_rule := COALESCE(p_rule, v_from.advance_rule);
  IF v_rule NOT IN ('top_n_overall','top_n_per_group','top_n_total') THEN v_rule := 'top_n_overall'; END IF;
  SELECT count(*) INTO v_g FROM groups WHERE stage_id = v_from.id;
  v_base := p_top_n / GREATEST(v_g, 1);
  DELETE FROM stage_qualifications WHERE from_stage_id = v_from.id AND to_stage_id = v_to.id;
  WITH t AS (
    SELECT gp.registration_id, gp.group_id,
           sum(mr.points_awarded) AS pts, sum(mr.kills) AS kl, min(mr.placement) AS bp
    FROM group_participants gp
    JOIN groups g ON g.id = gp.group_id AND g.stage_id = v_from.id
    JOIN matches m ON m.group_id = gp.group_id AND m.stage_id = v_from.id
    JOIN match_results mr ON mr.match_id = m.id AND mr.registration_id = gp.registration_id AND mr.is_current AND mr.approval_status = 'approved'
    GROUP BY gp.registration_id, gp.group_id
  ), r AS (
    SELECT t.*, row_number() OVER (PARTITION BY group_id ORDER BY pts DESC, kl DESC, bp ASC NULLS LAST, registration_id) AS room_rn,
           row_number() OVER (ORDER BY pts DESC, kl DESC, bp ASC NULLS LAST, registration_id) AS all_rn
    FROM t
  ), guaranteed AS (
    SELECT registration_id FROM r WHERE v_rule = 'top_n_total' AND room_rn <= v_base
  ), filler AS (
    SELECT registration_id FROM r
    WHERE v_rule = 'top_n_total' AND room_rn > v_base
    ORDER BY all_rn LIMIT GREATEST(p_top_n - (SELECT count(*) FROM guaranteed), 0)
  ), picked AS (
    SELECT registration_id FROM r WHERE v_rule = 'top_n_per_group' AND room_rn <= p_top_n
    UNION SELECT registration_id FROM r WHERE v_rule = 'top_n_overall' AND all_rn <= p_top_n
    UNION SELECT registration_id FROM guaranteed
    UNION SELECT registration_id FROM filler
  )
  INSERT INTO stage_qualifications (from_stage_id, to_stage_id, registration_id, rank_position)
  SELECT v_from.id, v_to.id, r.registration_id, row_number() OVER (ORDER BY r.pts DESC, r.kl DESC, r.bp ASC NULLS LAST, r.registration_id)
  FROM r JOIN picked p ON p.registration_id = r.registration_id;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  SELECT count(DISTINCT gp.registration_id) INTO v_players FROM group_participants gp JOIN groups g ON g.id = gp.group_id AND g.stage_id = v_from.id;
  UPDATE stages SET status = 'completed', qualify_count = p_top_n, advance_rule = v_rule WHERE id = v_from.id;
  RETURN jsonb_build_object('qualified', v_cnt, 'wanted', p_top_n, 'players_in_stage', v_players, 'to_stage', v_to.stage_order, 'rule', v_rule, 'groups', v_g, 'per_group_base', v_base);
END $$;
