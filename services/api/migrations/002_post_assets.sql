CREATE TABLE IF NOT EXISTS post_assets (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  mime TEXT NOT NULL DEFAULT 'image/jpeg',
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_post_assets_post ON post_assets(post_id);
