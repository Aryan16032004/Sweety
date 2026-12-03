-- Initial database schema for Sweety (Blood Glucose Tracker)
-- Note: We enforce rules in BOTH backend JavaScript (for friendly user errors)
-- and PostgreSQL constraints (for data integrity at the database layer).

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS readings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  slot TEXT NOT NULL CHECK (
    slot IN (
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
      'After dinner'
    )
  ),
  value INTEGER NOT NULL CHECK (value BETWEEN 40 AND 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Only one reading per slot per day per user
  UNIQUE (user_id, reading_date, slot)
);

-- Speeds up queries that fetch or count a user's readings for a specific date or date range
CREATE INDEX IF NOT EXISTS idx_readings_user_date
  ON readings (user_id, reading_date);
