-- Remap legacy private collections, then enforce UNIQUE(collection, slug, private).
UPDATE posts SET collection = 'cases', private = 1 WHERE collection = 'incidents';
UPDATE posts SET collection = 'knowledge', private = 1 WHERE collection IN ('notes', 'drafts', 'assets');

CREATE TABLE IF NOT EXISTS posts_v2 (
  id TEXT PRIMARY KEY,
  collection TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  date TEXT NOT NULL,
  body TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  private INTEGER NOT NULL DEFAULT 0,
  extra TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (collection, slug, private)
);

INSERT OR REPLACE INTO posts_v2
SELECT id, collection, slug, title, description, category, tags, date, body, featured, private, extra, created_at, updated_at
FROM posts;

DROP TABLE posts;
ALTER TABLE posts_v2 RENAME TO posts;

CREATE INDEX IF NOT EXISTS idx_posts_collection_date ON posts(collection, date DESC);
CREATE INDEX IF NOT EXISTS idx_posts_private ON posts(private, collection);
