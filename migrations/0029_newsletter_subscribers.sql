CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY NOT NULL,
  resend_contact_id TEXT,
  first_name TEXT,
  unsubscribed INTEGER NOT NULL DEFAULT 0,
  adventures_opted_in INTEGER NOT NULL DEFAULT 0,
  tools_opted_in INTEGER NOT NULL DEFAULT 0,
  shop_opted_in INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_synced_at INTEGER
);

CREATE INDEX IF NOT EXISTS newsletter_subscribers_unsubscribed_idx
  ON newsletter_subscribers(unsubscribed);

CREATE INDEX IF NOT EXISTS newsletter_subscribers_last_synced_idx
  ON newsletter_subscribers(last_synced_at DESC);