const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, cleanTestDb, closeTestDb } = require('./helpers/testDb');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-jest';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

async function registerUser(name, email) {
  const res = await request(app).post('/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body;
}

describe('Reports integration tests', () => {
  let token;

  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb();
    const user = await registerUser('Aryan', 'aryan@example.com');
    token = user.token;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('calculates highest, lowest, and average rounded to 1 decimal for daily, month-to-date, and monthly', async () => {
    // Seed readings across Oct, Nov, and Dec 2026 via the real POST /readings API
    const entries = [
      // October (should be excluded from monthly when D=2026-12-03)
      { reading_date: '2026-10-31', slot: 'Morning (fasting)', value: 250 },
      // November (whole previous month for D=2026-12-03)
      { reading_date: '2026-11-01', slot: 'Morning (fasting)', value: 90 },
      { reading_date: '2026-11-30', slot: 'After dinner', value: 131 },
      // December 1st (part of month-to-date for D=2026-12-03)
      { reading_date: '2026-12-01', slot: 'Morning (fasting)', value: 88 },
      // December 3rd (target day: 95 + 112 + 140 = 347 -> avg 115.666... -> 115.7)
      { reading_date: '2026-12-03', slot: 'After lunch', value: 140 },
      { reading_date: '2026-12-03', slot: 'Morning (fasting)', value: 95 },
      { reading_date: '2026-12-03', slot: 'After breakfast', value: 112 },
    ];

    for (const entry of entries) {
      const res = await request(app)
        .post('/readings')
        .set('Authorization', `Bearer ${token}`)
        .send(entry);
      expect(res.status).toBe(201);
    }

    // Daily report
    const daily = await request(app)
      .get('/reports/daily?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);

    expect(daily.status).toBe(200);
    expect(daily.body).toMatchObject({
      from: '2026-12-03',
      to: '2026-12-03',
      highest: 140,
      lowest: 95,
      average: 115.7,
      count: 3,
    });
    expect(daily.body.readings.map((r) => r.slot)).toEqual([
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
    ]);

    // Month-to-date report: (88 + 95 + 112 + 140) / 4 = 108.75 -> 108.8
    const mtd = await request(app)
      .get('/reports/month-to-date?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);

    expect(mtd.status).toBe(200);
    expect(mtd.body).toEqual({
      from: '2026-12-01',
      to: '2026-12-03',
      highest: 140,
      lowest: 88,
      average: 108.8,
      count: 4,
    });

    // Monthly report (November): (90 + 131) / 2 = 110.5
    const monthly = await request(app)
      .get('/reports/monthly?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);

    expect(monthly.status).toBe(200);
    expect(monthly.body).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      highest: 131,
      lowest: 90,
      average: 110.5,
      count: 2,
    });
  });

  it('returns count 0 and null stats when there are no readings (not an error)', async () => {
    const daily = await request(app)
      .get('/reports/daily?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body).toEqual({
      from: '2026-12-03',
      to: '2026-12-03',
      highest: null,
      lowest: null,
      average: null,
      count: 0,
      readings: [],
    });

    const monthly = await request(app)
      .get('/reports/monthly?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);
    expect(monthly.status).toBe(200);
    expect(monthly.body).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      highest: null,
      lowest: null,
      average: null,
      count: 0,
    });
  });

  it('GET /reports/chart returns { from, to, data } with one object per day of the month', async () => {
    const unauth = await request(app).get('/reports/chart?date=2026-12-03');
    expect(unauth.status).toBe(401);

    await request(app)
      .post('/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-12-03', slot: 'Morning (fasting)', value: 102 });

    const res = await request(app)
      .get('/reports/chart?date=2026-12-03')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.from).toBe('2026-12-01');
    expect(res.body.to).toBe('2026-12-31');
    expect(res.body.data).toHaveLength(31);
    expect(res.body.data[2]).toEqual({
      day: 3,
      date: '2026-12-03',
      morning: 102,
      afterBreakfast: null,
      afterLunch: null,
      afterDinner: null,
    });
  });
});
