-- 0042: choose the competition format per stage (single elimination / double elimination for teams).
-- Switching the format clears the stage's matches so it can be seeded again; blocked once results exist.

CREATE OR REPLACE FUNCTION admin_set_stage_format(p_stage_id uuid, p_format text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_s stages%ROWTYPE;
BEGIN
  SELECT * INTO v_s FROM stages WHERE id = p_stage_id;
  IF v_s.id IS NULL THEN RAISE EXCEPTION 'STAGE_NOT_FOUND'; END IF;
  IF auth.uid() IS NULL OR NOT is_tournament_staff(v_s.tournament_id, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_format NOT IN ('single_elim', 'double_elim', 'knockout', 'ffa', 'points', 'groups') THEN RAISE EXCEPTION 'BAD_FORMAT'; END IF;
  IF EXISTS (SELECT 1 FROM matches m WHERE m.stage_id = p_stage_id AND m.status = 'completed') THEN RAISE EXCEPTION 'STAGE_HAS_RESULTS'; END IF;
  DELETE FROM matches WHERE stage_id = p_stage_id;
  UPDATE stages SET format = p_format WHERE id = p_stage_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (auth.uid(), 'stage_format', 'stage', p_stage_id, jsonb_build_object('format', v_s.format), jsonb_build_object('format', p_format));
  RETURN jsonb_build_object('stage_id', p_stage_id, 'format', p_format);
END $$;

REVOKE ALL ON FUNCTION admin_set_stage_format(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_set_stage_format(uuid, text) TO authenticated;
