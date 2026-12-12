CREATE TABLE IF NOT EXISTS newsletters (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  preview_text TEXT,
  topic TEXT NOT NULL CHECK (topic IN ('adventures', 'tools', 'shop', 'all')),
  body_markdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at INTEGER,
  resend_broadcast_id TEXT,
  broadcast_sent_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS newsletters_status_published_idx
  ON newsletters(status, published_at DESC);

CREATE INDEX IF NOT EXISTS newsletters_topic_published_idx
  ON newsletters(topic, published_at DESC);