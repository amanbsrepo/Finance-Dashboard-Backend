-- REAL cannot hold values such as 0.1 exactly, so money becomes a whole number of paise.
CREATE TABLE financial_records_new (
  id           TEXT PRIMARY KEY,
  amount_paise INTEGER NOT NULL CHECK(typeof(amount_paise) = 'integer' AND amount_paise > 0),
  type         TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  category     TEXT NOT NULL,
  date         TEXT NOT NULL,
  description  TEXT,
  created_by   TEXT NOT NULL REFERENCES users(id),
  is_deleted   INTEGER NOT NULL DEFAULT 0 CHECK(is_deleted IN (0, 1)),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO financial_records_new
  (id, amount_paise, type, category, date, description, created_by, is_deleted, created_at, updated_at)
SELECT id, CAST(ROUND(amount * 100) AS INTEGER), type, category, date, description, created_by, is_deleted,
       created_at, updated_at
FROM financial_records;

DROP TABLE financial_records;
ALTER TABLE financial_records_new RENAME TO financial_records;

-- Every list and total skips deleted rows, so the indexes do too.
CREATE INDEX idx_records_date     ON financial_records(date)           WHERE is_deleted = 0;
CREATE INDEX idx_records_category ON financial_records(category, date) WHERE is_deleted = 0;
