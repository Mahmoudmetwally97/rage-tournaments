-- Discord bot: announce a tournament in one channel when its registration opens. Off until the owner sets a channel.
CREATE TABLE IF NOT EXISTS bot_announce_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  guild_id text NOT NULL,
  channel_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bot_announced (
  tournament_id uuid PRIMARY KEY REFERENCES tournaments(id) ON DELETE CASCADE,
  message_id text,
  announced_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bot_announce_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bot_announced ENABLE ROW LEVEL SECURITY;
