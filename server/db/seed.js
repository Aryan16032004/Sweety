const bcrypt = require('bcrypt');
const { pool } = require('./index');

const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@sweety.com',
  password: 'Demo@1234',
};

const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Formats a local Date into YYYY-MM-DD without UTC shifting.
 */
function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates a realistic glucose value based on whether the slot is fasting or post-meal.
 */
function realisticValueForSlot(slot) {
  if (slot === 'Morning (fasting)') {
    return randomInt(80, 118);
  }
  return randomInt(115, 220);
}

/**
 * Builds ~40 days of readings ending today (so none are in the future,
 * and both the current month and previous month are covered).
 */
function buildSampleReadings(days = 40) {
  const today = new Date();
  const readings = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const readingDate = toDateString(d);

    // Pick 2 to 4 slots for each day so not every slot is filled every day
    const slotCount = randomInt(2, 4);
    const shuffledSlots = [...SLOTS].sort(() => Math.random() - 0.5);
    const chosenSlots = shuffledSlots.slice(0, slotCount);

    for (const slot of chosenSlots) {
      readings.push({
        reading_date: readingDate,
        slot,
        value: realisticValueForSlot(slot),
      });
    }
  }

  return readings;
}

async function seed() {
  if (!process.env.DATABASE_URL) {
    console.error('Error: DATABASE_URL is not set in your root .env file.');
    process.exit(1);
  }

  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    // Make seeding idempotent: removing the old demo user also deletes
    // all of their readings via ON DELETE CASCADE.
    await client.query('DELETE FROM users WHERE email = $1', [DEMO_USER.email]);

    const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [DEMO_USER.name, DEMO_USER.email, passwordHash]
    );
    const userId = userResult.rows[0].id;

    const readings = buildSampleReadings(40);
    for (const r of readings) {
      await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)`,
        [userId, r.reading_date, r.slot, r.value]
      );
    }

    await client.query('COMMIT');
    console.log(
      `Seeded demo user (${DEMO_USER.email} / ${DEMO_USER.password}) with ${readings.length} readings across 40 days.`
    );
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK');
    }
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

seed();
