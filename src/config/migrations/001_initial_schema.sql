-- IF NOT EXISTS lets databases created before migrations were added continue from here.
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  password    TEXT NOT NULL,
  role        TEXT NOT NULL CHECK(role IN ('viewer', 'analyst', 'admin')),
  status      TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS financial_records (
  id          TEXT PRIMARY KEY,
  amount      REAL NOT NULL CHECK(amount > 0),
  type        TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  category    TEXT NOT NULL,
  date        TEXT NOT NULL,
  description TEXT,
  created_by  TEXT NOT NULL REFERENCES users(id),
  is_deleted  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
