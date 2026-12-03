// Set a test-only JWT secret before importing app/middleware
process.env.JWT_SECRET = 'test-jwt-secret-for-jest';
process.env.JWT_EXPIRES_IN = '1h';

jest.mock('../db', () => ({
  query: jest.fn(),
}));

const bcrypt = require('bcrypt');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const db = require('../db');
const app = require('../src/app');
const authMiddleware = require('../src/middleware/authMiddleware');
const errorHandler = require('../src/middleware/errorHandler');

describe('Auth routes and middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/register', () => {
    it('registers a user, hashes the password, and never returns password_hash', async () => {
      db.query
        // 1st query: duplicate check returns no existing user
        .mockResolvedValueOnce({ rows: [] })
        // 2nd query: INSERT RETURNING returns the newly created user
        .mockResolvedValueOnce({
          rows: [
            {
              id: 1,
              name: 'Aryan',
              email: 'aryan@example.com',
              created_at: '2026-12-03T10:00:00.000Z',
            },
          ],
        });

      const res = await request(app).post('/auth/register').send({
        name: 'Aryan',
        email: 'Aryan@Example.com',
        password: 'password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: 1,
        name: 'Aryan',
        email: 'aryan@example.com',
        created_at: '2026-12-03T10:00:00.000Z',
      });
      expect(res.body.user.password_hash).toBeUndefined();

      // Verify the password passed to the INSERT query is a bcrypt hash, not plaintext
      const insertParams = db.query.mock.calls[1][1];
      expect(insertParams[1]).toBe('aryan@example.com');
      expect(insertParams[2]).not.toBe('password123');
      expect(await bcrypt.compare('password123', insertParams[2])).toBe(true);
    });

    it('rejects missing name with 400', async () => {
      const res = await request(app).post('/auth/register').send({
        name: '   ',
        email: 'aryan@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Name is required.' });
      expect(db.query).not.toHaveBeenCalled();
    });

    it('rejects invalid email format with 400', async () => {
      const res = await request(app).post('/auth/register').send({
        name: 'Aryan',
        email: 'not-an-email',
        password: 'password123',
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Please enter a valid email address.' });
      expect(db.query).not.toHaveBeenCalled();
    });

    it('rejects passwords shorter than 8 characters with 400', async () => {
      const res = await request(app).post('/auth/register').send({
        name: 'Aryan',
        email: 'aryan@example.com',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: 'Password must be at least 8 characters long.',
      });
      expect(db.query).not.toHaveBeenCalled();
    });

    it('rejects duplicate emails with 409', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

      const res = await request(app).post('/auth/register').send({
        name: 'Aryan',
        email: 'aryan@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: 'An account with this email already exists.',
      });
    });
  });

  describe('POST /auth/login', () => {
    it('logs in a valid user and returns JWT + user without password_hash', async () => {
      const passwordHash = await bcrypt.hash('password123', 4);
      db.query.mockResolvedValueOnce({
        rows: [
          {
            id: 7,
            name: 'Aryan',
            email: 'aryan@example.com',
            password_hash: passwordHash,
            created_at: '2026-12-03T10:00:00.000Z',
          },
        ],
      });

      const res = await request(app).post('/auth/login').send({
        email: 'aryan@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: 7,
        name: 'Aryan',
        email: 'aryan@example.com',
        created_at: '2026-12-03T10:00:00.000Z',
      });
      expect(res.body.user.password_hash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.userId).toBe(7);
      expect(decoded.email).toBe('aryan@example.com');
    });

    it('rejects wrong password with 401', async () => {
      const passwordHash = await bcrypt.hash('password123', 4);
      db.query.mockResolvedValueOnce({
        rows: [
          {
            id: 7,
            name: 'Aryan',
            email: 'aryan@example.com',
            password_hash: passwordHash,
            created_at: '2026-12-03T10:00:00.000Z',
          },
        ],
      });

      const res = await request(app).post('/auth/login').send({
        email: 'aryan@example.com',
        password: 'wrongpassword',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Invalid email or password.' });
    });

    it('rejects unknown email with 401', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app).post('/auth/login').send({
        email: 'nobody@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Invalid email or password.' });
    });
  });

  describe('authMiddleware', () => {
    // Build a tiny test app to verify authMiddleware + centralized errorHandler
    const protectedApp = express();
    protectedApp.get('/protected', authMiddleware, (req, res) => {
      res.json({ user: req.user });
    });
    protectedApp.use(errorHandler);

    it('rejects requests without an Authorization Bearer token', async () => {
      const res = await request(protectedApp).get('/protected');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Authentication required.' });
    });

    it('rejects requests with an invalid token', async () => {
      const res = await request(protectedApp)
        .get('/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Invalid or expired token.' });
    });

    it('sets req.user when given a valid JWT', async () => {
      const token = jwt.sign(
        { userId: 42, email: 'aryan@example.com' },
        process.env.JWT_SECRET
      );

      const res = await request(protectedApp)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        user: { id: 42, email: 'aryan@example.com' },
      });
    });
  });
});
