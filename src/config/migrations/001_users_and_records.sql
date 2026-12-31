CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('viewer', 'analyst', 'admin')),
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Money is a whole number of paise, because decimals such as 0.1 are not exact in floating point.
CREATE TABLE financial_records (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  type         TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category     TEXT NOT NULL,
  date         DATE NOT NULL,
  description  TEXT,
  created_by   UUID NOT NULL REFERENCES users (id),
  is_deleted   BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every list and total skips deleted rows, so these indexes do too.
CREATE INDEX idx_records_date     ON financial_records (date)           WHERE NOT is_deleted;
CREATE INDEX idx_records_category ON financial_records (category, date) WHERE NOT is_deleted;

-- PostgreSQL does not index foreign keys by itself.
CREATE INDEX idx_records_created_by ON financial_records (created_by);
