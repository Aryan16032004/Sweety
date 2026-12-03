const request = require('supertest');
const app = require('../src/app');
const db = require('../db');
const { setupTestDb, cleanTestDb, closeTestDb } = require('./helpers/testDb');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-jest';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

describe('Auth integration tests', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('registers a new user, hashes password in DB, and never exposes password_hash', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Aryan',
      email: 'Aryan@Example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: 'Aryan',
      email: 'aryan@example.com',
    });
    expect(res.body.user.password_hash).toBeUndefined();

    const dbUser = await db.query(
      'SELECT email, password_hash FROM users WHERE id = $1',
      [res.body.user.id]
    );
    expect(dbUser.rows[0].email).toBe('aryan@example.com');
    expect(dbUser.rows[0].password_hash).not.toBe('password123');
    expect(dbUser.rows[0].password_hash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/auth/register').send({
      name: 'Aryan',
      email: 'aryan@example.com',
      password: 'password123',
    });

    const duplicateRes = await request(app).post('/auth/register').send({
      name: 'Aryan Two',
      email: 'ARYAN@example.com',
      password: 'password123',
    });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body).toEqual({
      error: 'An account with this email already exists.',
    });
  });

  it('logs in with valid credentials and rejects wrong password with 401', async () => {
    await request(app).post('/auth/register').send({
      name: 'Aryan',
      email: 'aryan@example.com',
      password: 'password123',
    });

    const goodLogin = await request(app).post('/auth/login').send({
      email: 'aryan@example.com',
      password: 'password123',
    });

    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.token).toEqual(expect.any(String));
    expect(goodLogin.body.user.password_hash).toBeUndefined();

    const badLogin = await request(app).post('/auth/login').send({
      email: 'aryan@example.com',
      password: 'wrongpassword',
    });

    expect(badLogin.status).toBe(401);
    expect(badLogin.body).toEqual({ error: 'Invalid email or password.' });
  });

  it('returns 401 when accessing /readings without a token or with a bad token', async () => {
    const noTokenRes = await request(app).get('/readings');
    expect(noTokenRes.status).toBe(401);
    expect(noTokenRes.body).toEqual({ error: 'Authentication required.' });

    const badTokenRes = await request(app)
      .get('/readings')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(badTokenRes.status).toBe(401);
    expect(badTokenRes.body).toEqual({ error: 'Invalid or expired token.' });
  });
});
