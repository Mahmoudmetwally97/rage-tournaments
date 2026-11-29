-- 0040: SD stage formats — single and double elimination share the existing stages.format field.
-- matches gains a bracket side (winners / losers / grand final), a link to where its loser drops,
-- and a flag for the deciding game (the reset final in double elimination).

ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_format_check;
ALTER TABLE stages
  ADD CONSTRAINT stages_format_check
  CHECK (format IN ('ffa', 'points', 'groups', 'knockout', 'single_elim', 'double_elim'));

ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS bracket text,
  ADD COLUMN IF NOT EXISTS loser_next_match_id uuid REFERENCES matches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_reset boolean NOT NULL DEFAULT false;

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_bracket_check;
ALTER TABLE matches
  ADD CONSTRAINT matches_bracket_check
  CHECK (bracket IS NULL OR bracket IN ('winners', 'losers', 'final'));

CREATE INDEX IF NOT EXISTS ix_matches_loser_next ON matches(loser_next_match_id);
