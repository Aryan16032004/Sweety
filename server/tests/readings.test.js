process.env.JWT_SECRET = 'test-jwt-secret-for-jest';

jest.mock('../db', () => ({
  query: jest.fn(),
}));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const db = require('../db');
const app = require('../src/app');
const { getTodayDateString } = require('../src/validators/readingValidator');

function makeToken(userId = 1, email = 'aryan@example.com') {
  return jwt.sign({ userId, email }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function getTomorrowDateString() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('Readings routes (/readings)', () => {
  const token = makeToken(1);
  const today = getTodayDateString();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Auth protection', () => {
    it('rejects unauthenticated requests on all /readings endpoints', async () => {
      const postRes = await request(app).post('/readings').send({});
      const getRes = await request(app).get('/readings');
      const putRes = await request(app).put('/readings/1').send({});
      const delRes = await request(app).delete('/readings/1');

      expect(postRes.status).toBe(401);
      expect(getRes.status).toBe(401);
      expect(putRes.status).toBe(401);
      expect(delRes.status).toBe(401);
    });
  });

  describe('POST /readings validation order & rules', () => {
    it('checks required value first (even if slot and date are invalid)', async () => {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: '',
          slot: 'Invalid slot',
          reading_date: '2099-01-01',
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Please enter a glucose value.' });
      expect(db.query).not.toHaveBeenCalled();
    });

    it('checks whole number 40-600 second (rejects decimals and out-of-range)', async () => {
      for (const badValue of [39, 601, 110.5, 'abc']) {
        const res = await request(app)
          .post('/readings')
          .set('Authorization', `Bearer ${token}`)
          .send({
            value: badValue,
            slot: 'Invalid slot',
            reading_date: '2099-01-01',
          });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
          error: 'Value must be between 40 and 600 mg/dl.',
        });
      }
      expect(db.query).not.toHaveBeenCalled();
    });

    it('checks valid slot third (before future-date check)', async () => {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 110,
          slot: 'Midnight snack',
          reading_date: '2099-01-01',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Slot must be one of/);
      expect(db.query).not.toHaveBeenCalled();
    });

    it('checks future date fourth with exact message', async () => {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 110,
          slot: 'Morning (fasting)',
          reading_date: getTomorrowDateString(),
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Date cannot be in the future.' });
      expect(db.query).not.toHaveBeenCalled();
    });

    it('rejects duplicate slot on the same date with 409', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 10 }] });

      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 135,
          slot: 'After lunch',
          reading_date: today,
        });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: 'You already have an After lunch reading for this date.',
      });
    });

    it('rejects adding a 5th reading on the same day with 400', async () => {
      db.query
        // Duplicate slot check returns no match
        .mockResolvedValueOnce({ rows: [] })
        // Count check returns 4 readings already on that date
        .mockResolvedValueOnce({ rows: [{ count: 4 }] });

      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 135,
          slot: 'After dinner',
          reading_date: today,
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: 'You can add only 4 readings per day.',
      });
    });

    it('creates a valid reading (accepting boundary values 40 and 600)', async () => {
      const createdRow = {
        id: 1,
        user_id: 1,
        reading_date: today,
        slot: 'Morning (fasting)',
        value: 40,
        created_at: '2026-12-03T08:00:00.000Z',
        updated_at: '2026-12-03T08:00:00.000Z',
      };

      db.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ count: 0 }] })
        .mockResolvedValueOnce({ rows: [createdRow] });

      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 40,
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      expect(res.status).toBe(201);
      expect(res.body).toEqual(createdRow);
    });
  });

  describe('GET /readings', () => {
    it('returns paginated readings for the authenticated user with optional date filter', async () => {
      const rows = [
        {
          id: 5,
          user_id: 1,
          reading_date: today,
          slot: 'After breakfast',
          value: 142,
        },
      ];

      db.query
        .mockResolvedValueOnce({ rows: [{ total: 1 }] })
        .mockResolvedValueOnce({ rows });

      const res = await request(app)
        .get(`/readings?date=${today}&page=1&limit=10`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: rows,
        total: 1,
        page: 1,
        limit: 10,
      });

      // Verify user_id and date filter were passed as SQL parameters
      expect(db.query.mock.calls[0][1]).toEqual([1, today]);
      expect(db.query.mock.calls[1][1]).toEqual([1, today, 10, 0]);
    });
  });

  describe('PUT /readings/:id', () => {
    it('returns 404 when trying to edit another user’s or missing reading', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .put('/readings/999')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 120,
          slot: 'Morning (fasting)',
          reading_date: today,
        });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Reading not found.' });
    });

    it('excludes the current reading from duplicate-slot and max-4 checks on update', async () => {
      const updatedRow = {
        id: 12,
        user_id: 1,
        reading_date: today,
        slot: 'After lunch',
        value: 150,
      };

      db.query
        // Ownership check passes
        .mockResolvedValueOnce({ rows: [{ id: 12 }] })
        // Duplicate slot check excludes id 12 -> 0 rows
        .mockResolvedValueOnce({ rows: [] })
        // Count check excludes id 12 -> 3 other readings (< 4)
        .mockResolvedValueOnce({ rows: [{ count: 3 }] })
        // UPDATE RETURNING
        .mockResolvedValueOnce({ rows: [updatedRow] });

      const res = await request(app)
        .put('/readings/12')
        .set('Authorization', `Bearer ${token}`)
        .send({
          value: 150,
          slot: 'After lunch',
          reading_date: today,
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual(updatedRow);

      // Confirm excludeId (12) was passed to both duplicate-slot and count queries
      expect(db.query.mock.calls[1][1]).toEqual([1, today, 'After lunch', 12]);
      expect(db.query.mock.calls[2][1]).toEqual([1, today, 12]);
    });
  });

  describe('DELETE /readings/:id', () => {
    it('returns 404 when trying to delete another user’s reading', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .delete('/readings/999')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Reading not found.' });
    });

    it('deletes an owned reading and returns 200', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 12 }] });

      const res = await request(app)
        .delete('/readings/12')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: 'Reading deleted.', id: 12 });
      expect(db.query.mock.calls[0][1]).toEqual([12, 1]);
    });
  });
});
