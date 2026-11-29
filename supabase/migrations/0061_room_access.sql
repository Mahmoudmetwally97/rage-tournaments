-- Preview feature: optional custom-room access for a tournament (shown in "My path" once the player is checked in).
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS room_code text,
  ADD COLUMN IF NOT EXISTS room_link text;
