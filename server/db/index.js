const path = require('path');
const dotenv = require('dotenv');
const { Pool } = require('pg');

// Load environment variables from the root sweety/.env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// In test mode (Jest sets NODE_ENV=test), strictly use TEST_DATABASE_URL so tests
// never accidentally truncate or mutate your development/production database.
const isTestEnv = process.env.NODE_ENV === 'test';
const connectionString =
  (isTestEnv ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL) || '';

// Managed cloud Postgres providers like Supabase require SSL for remote connections,
// while local/Docker Postgres usually runs without SSL. Enable SSL automatically for
// non-local hosts (or when DB_SSL=true) so both environments work without code changes.
const isLocalDb =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1');

const useSsl =
  process.env.DB_SSL === 'true'
    ? true
    : process.env.DB_SSL === 'false'
      ? false
      : connectionString !== '' && !isLocalDb;

// Using a Pool instead of a single Client lets our Express server reuse
// database connections safely across concurrent requests.
const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

// Log unexpected errors on idle background clients so they don't crash silently
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

module.exports = {
  pool,
  // Helper for running parameterized SQL queries: query('SELECT * FROM users WHERE id = $1', [id])
  query: (text, params) => pool.query(text, params),
};
