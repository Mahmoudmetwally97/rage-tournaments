-- 0035: take an absent player out of their room (before the room has results) and undo their check-in so re-seeding does not bring them back.
CREATE OR REPLACE FUNCTION admin_remove_from_room(p_registration_id uuid, p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_tid uuid; v_ign text;
BEGIN
  SELECT s.tournament_id INTO v_tid FROM groups g JOIN stages s ON s.id = g.stage_id WHERE g.id = p_group_id;
  IF v_tid IS NULL THEN RAISE EXCEPTION 'GROUP_NOT_FOUND'; END IF;
  IF auth.uid() IS NULL OR NOT is_tournament_staff(v_tid, ARRAY['tournament_manager']) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF NOT EXISTS (SELECT 1 FROM group_participants WHERE group_id = p_group_id AND registration_id = p_registration_id) THEN RAISE EXCEPTION 'PLAYER_NOT_IN_STAGE'; END IF;
  IF EXISTS (SELECT 1 FROM match_results mr JOIN matches m ON m.id = mr.match_id WHERE m.group_id = p_group_id)
     OR EXISTS (SELECT 1 FROM matches WHERE group_id = p_group_id AND status = 'completed') THEN RAISE EXCEPTION 'ROOM_HAS_RESULTS'; END IF;
  DELETE FROM match_participants WHERE registration_id = p_registration_id AND match_id IN (SELECT id FROM matches WHERE group_id = p_group_id);
  DELETE FROM group_participants WHERE group_id = p_group_id AND registration_id = p_registration_id;
  UPDATE registrations SET status = 'confirmed' WHERE id = p_registration_id AND tournament_id = v_tid AND status = 'checked_in' RETURNING ign_snapshot INTO v_ign;
  DELETE FROM registration_checkins WHERE registration_id = p_registration_id;
  INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, after_state)
  VALUES (auth.uid(), 'room_remove_player', 'registration', p_registration_id, jsonb_build_object('group_id', p_group_id, 'ign', v_ign, 'new_status', 'confirmed'));
  RETURN jsonb_build_object('removed', true);
END $$;
REVOKE ALL ON FUNCTION admin_remove_from_room(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_remove_from_room(uuid, uuid) TO authenticated;
