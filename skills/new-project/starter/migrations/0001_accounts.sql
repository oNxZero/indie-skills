-- Accounts. Times are milliseconds since 1970. Tokens are stored only as SHA-256, keys of counters only as HMAC.
CREATE TABLE users (
  id      TEXT PRIMARY KEY,
  email   TEXT NOT NULL UNIQUE,   -- confirmed: a row exists only after the link in the mail was used
  pass    TEXT NOT NULL,          -- scrypt$log2N$r$p$salt$hash
  created INTEGER NOT NULL
);
CREATE TABLE sessions (
  hash    TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  until   INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_until ON sessions(until);
-- "Choose a password" links: the same one for a new account and a forgotten password.
CREATE TABLE links (
  hash  TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  until INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX links_email ON links(email, until);
CREATE INDEX links_until ON links(until);
-- Exact limits: one row per key and window, counted in one statement.
CREATE TABLE counters (
  key   TEXT PRIMARY KEY,
  until INTEGER NOT NULL,
  n     INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX counters_until ON counters(until);
