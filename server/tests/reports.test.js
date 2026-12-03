process.env.JWT_SECRET = 'test-jwt-secret-for-jest';

jest.mock('../db', () => ({
  query: jest.fn(),
}));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const db = require('../db');
const app = require('../src/app');

function makeToken(userId = 1, email = 'aryan@example.com') {
  return jwt.sign({ userId, email }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

describe('Reports routes (/reports)', () => {
  const token = makeToken(1);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requires authentication on all report routes', async () => {
    const daily = await request(app).get('/reports/daily?date=2026-12-03');
    const mtd = await request(app).get('/reports/month-to-date?date=2026-12-03');
    const monthly = await request(app).get('/reports/monthly?date=2026-12-03');

    expect(daily.status).toBe(401);
    expect(mtd.status).toBe(401);
    expect(monthly.status).toBe(401);
  });

  it('rejects invalid ?date= parameter with 400', async () => {
    const res = await request(app)
      .get('/reports/daily?date=2026-02-30')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'Please enter a valid date (YYYY-MM-DD).',
    });
  });

  describe('GET /reports/daily', () => {
    it('returns stats, from/to, and readings list for the day', async () => {
      const readings = [
        { id: 1, reading_date: '2026-12-03', slot: 'Morning (fasting)', value: 95 },
        { id: 2, reading_date: '2026-12-03', slot: 'After lunch', value: 142 },
      ];

      db.query
        .mockResolvedValueOnce({
          rows: [{ count: 2, highest: 142, lowest: 95, average: '118.5' }],
        })
        .mockResolvedValueOnce({ rows: readings });

      const res = await request(app)
        .get('/reports/daily?date=2026-12-03')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        from: '2026-12-03',
        to: '2026-12-03',
        highest: 142,
        lowest: 95,
        average: 118.5,
        count: 2,
        readings,
      });
      expect(db.query.mock.calls[0][1]).toEqual([1, '2026-12-03', '2026-12-03']);
    });

    it('returns count 0, null stats, and empty readings when none exist', async () => {
      db.query
        .mockResolvedValueOnce({
          rows: [{ count: 0, highest: null, lowest: null, average: null }],
        })
        .mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .get('/reports/daily?date=2026-12-03')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        from: '2026-12-03',
        to: '2026-12-03',
        highest: null,
        lowest: null,
        average: null,
        count: 0,
        readings: [],
      });
    });
  });

  describe('GET /reports/month-to-date', () => {
    it('returns stats from 1st of selected month to selected date', async () => {
      db.query.mockResolvedValueOnce({
        rows: [{ count: 5, highest: 160, lowest: 88, average: '118.4' }],
      });

      const res = await request(app)
        .get('/reports/month-to-date?date=2026-12-03')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        from: '2026-12-01',
        to: '2026-12-03',
        highest: 160,
        lowest: 88,
        average: 118.4,
        count: 5,
      });
      expect(db.query.mock.calls[0][1]).toEqual([1, '2026-12-01', '2026-12-03']);
    });
  });

  describe('GET /reports/monthly', () => {
    it('returns stats for the whole previous month (e.g. Jan -> previous Dec)', async () => {
      db.query.mockResolvedValueOnce({
        rows: [{ count: 0, highest: null, lowest: null, average: null }],
      });

      const res = await request(app)
        .get('/reports/monthly?date=2026-01-15')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        from: '2025-12-01',
        to: '2025-12-31',
        highest: null,
        lowest: null,
        average: null,
        count: 0,
      });
      expect(db.query.mock.calls[0][1]).toEqual([1, '2025-12-01', '2025-12-31']);
    });
  });
});
