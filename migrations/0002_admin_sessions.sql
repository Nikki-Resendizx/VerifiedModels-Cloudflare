CREATE TABLE IF NOT EXISTS admin_sessions (
  user_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  PRIMARY KEY (user_id, chat_id),
  action TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at
  ON admin_sessions(expires_at);
