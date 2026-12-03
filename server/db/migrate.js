const fs = require('fs');
const path = require('path');
const { pool } = require('./index');

async function runMigrations() {
  if (!process.env.DATABASE_URL) {
    console.error('Error: DATABASE_URL is not set in your root .env file.');
    console.error('Copy .env.example to .env and set your PostgreSQL connection string first.');
    process.exit(1);
  }

  // Find all .sql files in server/db/ and sort them so 001_, 002_, etc. run in order
  const migrationFiles = fs
    .readdirSync(__dirname)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  let client;

  try {
    client = await pool.connect();

    // Wrap migrations in a transaction so either everything succeeds or nothing is partially applied
    await client.query('BEGIN');

    for (const file of migrationFiles) {
      const filePath = path.join(__dirname, file);
      const sql = fs.readFileSync(filePath, 'utf8');
      console.log(`Running migration: ${file}`);
      await client.query(sql);
    }

    await client.query('COMMIT');
    console.log('All migrations completed successfully.');
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK');
    }
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    // Release the client (if acquired) and close the pool so the script exits cleanly
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

runMigrations();
