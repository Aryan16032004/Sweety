const bcrypt = require('bcrypt');
const { pool } = require('./index');

const DEMO_PATIENT = {
  name: 'Demo Patient',
  email: 'demo@sweety.com',
  password: 'Demo@1234',
  role: 'patient',
};

const SECOND_PATIENT = {
  name: 'Ananya Verma',
  email: 'ananya@sweety.com',
  password: 'Patient@1234',
  role: 'patient',
};

const DEMO_DOCTOR = {
  name: 'Dr. Priya Nair',
  email: 'doctor@sweety.com',
  password: 'Doctor@1234',
  role: 'doctor',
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
 * Builds `days` of readings ending today (so none are in the future,
 * and both the current month and previous month are covered when days >= 35).
 */
function buildSampleReadings(days = 40) {
  const today = new Date();
  const readings = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - offset
    );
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

async function createSeededUser(client, user) {
  const passwordHash = await bcrypt.hash(user.password, 10);
  const res = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [user.name, user.email, passwordHash, user.role]
  );
  return res.rows[0].id;
}

async function seedReadingsForUser(client, userId, days) {
  const readings = buildSampleReadings(days);
  for (const r of readings) {
    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)`,
      [userId, r.reading_date, r.slot, r.value]
    );
  }
  return readings.length;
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

    // Make seeding idempotent: removing the old seeded users also deletes
    // all of their readings and doctor_patients assignments via ON DELETE CASCADE.
    await client.query('DELETE FROM users WHERE email = ANY($1)', [
      [DEMO_PATIENT.email, SECOND_PATIENT.email, DEMO_DOCTOR.email],
    ]);

    const demoPatientId = await createSeededUser(client, DEMO_PATIENT);
    const secondPatientId = await createSeededUser(client, SECOND_PATIENT);
    const demoDoctorId = await createSeededUser(client, DEMO_DOCTOR);

    const demoCount = await seedReadingsForUser(client, demoPatientId, 40);
    const secondCount = await seedReadingsForUser(client, secondPatientId, 14);

    // Assign both seeded patients to the demo doctor
    await client.query(
      `INSERT INTO doctor_patients (doctor_id, patient_id)
       VALUES ($1, $2), ($1, $3)`,
      [demoDoctorId, demoPatientId, secondPatientId]
    );

    await client.query('COMMIT');
    console.log(
      `Seeded demo patient (${DEMO_PATIENT.email} / ${DEMO_PATIENT.password}) with ${demoCount} readings, ` +
        `${SECOND_PATIENT.email} with ${secondCount} readings, and ` +
        `demo doctor (${DEMO_DOCTOR.email} / ${DEMO_DOCTOR.password}) assigned to both.`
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
