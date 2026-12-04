const request = require('supertest');
const app = require('../src/app');
const { getTodayDateString } = require('../src/validators/readingValidator');
const { setupTestDb, cleanTestDb, closeTestDb } = require('./helpers/testDb');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-jest';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

function getTomorrowDateString() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function registerUser(name, email) {
  const res = await request(app).post('/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body;
}

describe('Readings integration tests', () => {
  const today = getTodayDateString();
  let tokenA;

  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb();
    const userA = await registerUser('User A', 'usera@example.com');
    tokenA = userA.token;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  describe('Validation rules', () => {
    it('rejects missing glucose value with exact message', async () => {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: '',
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Please enter a glucose value.' });
    });

    it('rejects values 39, 601, and non-integers (while allowing 40 and 600)', async () => {
      for (const badValue of [39, 601, 110.5, 'abc']) {
        const res = await request(app)
          .post('/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({
            value: badValue,
            slot: 'Morning (fasting)',
            reading_date: today,
          });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
          error: 'Value must be between 40 and 600 mg/dl.',
        });
      }

      const minRes = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 40,
          slot: 'Morning (fasting)',
          reading_date: today,
        });
      expect(minRes.status).toBe(201);

      const maxRes = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 600,
          slot: 'After dinner',
          reading_date: today,
        });
      expect(maxRes.status).toBe(201);
    });

    it('rejects a future date with exact message', async () => {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 110,
          slot: 'Morning (fasting)',
          reading_date: getTomorrowDateString(),
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Date cannot be in the future.' });
    });

    it('rejects duplicate slot on the same date with 409', async () => {
      await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 120,
          slot: 'After lunch',
          reading_date: today,
        });

      const dupRes = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 130,
          slot: 'After lunch',
          reading_date: today,
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body).toEqual({
        error: 'You already have an After lunch reading for this date.',
      });
    });

    it('rejects adding a 5th reading in the same day with 400', async () => {
      const slots = [
        'Morning (fasting)',
        'After breakfast',
        'After lunch',
        'After dinner',
      ];

      for (const slot of slots) {
        const res = await request(app)
          .post('/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ value: 115, slot, reading_date: today });
        expect(res.status).toBe(201);
      }

      const fifthRes = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 125,
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      expect(fifthRes.status).toBe(400);
      expect(fifthRes.body).toEqual({
        error: 'You can add only 4 readings per day.',
      });
    });
  });

  describe('User isolation and editing', () => {
    it('prevents another user from seeing, editing, or deleting someone else’s reading', async () => {
      const createRes = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 98,
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      const readingId = createRes.body.id;
      const userB = await registerUser('User B', 'userb@example.com');

      // User B sees 0 readings
      const listB = await request(app)
        .get('/readings')
        .set('Authorization', `Bearer ${userB.token}`);
      expect(listB.status).toBe(200);
      expect(listB.body).toEqual({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
      });

      // User B gets 404 when trying to edit User A's reading
      const editB = await request(app)
        .put(`/readings/${readingId}`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({
          value: 200,
          slot: 'Morning (fasting)',
          reading_date: today,
        });
      expect(editB.status).toBe(404);
      expect(editB.body).toEqual({ error: 'Reading not found.' });

      // User B gets 404 when trying to delete User A's reading
      const delB = await request(app)
        .delete(`/readings/${readingId}`)
        .set('Authorization', `Bearer ${userB.token}`);
      expect(delB.status).toBe(404);

      // User A's reading is still untouched
      const listA = await request(app)
        .get('/readings')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(listA.body.total).toBe(1);
      expect(listA.body.data[0].value).toBe(98);
    });

    it('allows editing an existing reading even when the day already has 4 readings', async () => {
      const slots = [
        'Morning (fasting)',
        'After breakfast',
        'After lunch',
        'After dinner',
      ];
      let firstId;

      for (let i = 0; i < slots.length; i += 1) {
        const res = await request(app)
          .post('/readings')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ value: 100 + i * 10, slot: slots[i], reading_date: today });
        if (i === 0) firstId = res.body.id;
      }

      const editRes = await request(app)
        .put(`/readings/${firstId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          value: 105,
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      expect(editRes.status).toBe(200);
      expect(editRes.body.value).toBe(105);
    });

    it('supports filtering GET /readings by from and to date range', async () => {
      await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ value: 90, slot: 'Morning (fasting)', reading_date: '2026-11-30' });

      await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ value: 110, slot: 'Morning (fasting)', reading_date: '2026-12-01' });

      const rangeRes = await request(app)
        .get('/readings?from=2026-12-01&to=2026-12-31&limit=200')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(rangeRes.status).toBe(200);
      expect(rangeRes.body.total).toBe(1);
      expect(rangeRes.body.data[0].reading_date).toBe('2026-12-01');
    });
  });
});
