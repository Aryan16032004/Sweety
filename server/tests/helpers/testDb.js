const fs = require('fs');
const path = require('path');
const { pool } = require('../../db');

/**
 * Ensures TEST_DATABASE_URL is configured and applies 001_init.sql to the test database.
 * Note: Jest runs suites sequentially (--runInBand) so table truncation never races across files.
 */
async function setupTestDb() {
  if (!process.env.TEST_DATABASE_URL) {
    throw new Error(
      'TEST_DATABASE_URL is not set. Add TEST_DATABASE_URL in sweety/.env pointing to a separate test database before running integration tests.'
    );
  }

  const migrationPath = path.resolve(__dirname, '../../db/001_init.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  await pool.query(sql);
}

/**
 * Clears all rows and resets serial IDs between tests for complete test isolation.
 */
async function cleanTestDb() {
  await pool.query('TRUNCATE TABLE readings, users RESTART IDENTITY CASCADE');
}

/**
 * Closes the shared pg Pool so Jest exits cleanly without open-handle warnings.
 */
async function closeTestDb() {
  await pool.end();
}

module.exports = {
  setupTestDb,
  cleanTestDb,
  closeTestDb,
};
