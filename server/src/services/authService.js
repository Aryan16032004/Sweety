const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../db');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Signs a JWT containing the user's id and email.
 * Throws if JWT_SECRET is missing so we never sign tokens with a hardcoded fallback secret.
 */
function createToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set.');
  }

  return jwt.sign(
    { userId: user.id, email: user.email },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * Registers a new user after validating name, email, and password.
 */
async function register({ name, email, password }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName) {
    throw new AppError('Name is required.', 400);
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Please enter a valid email address.', 400);
  }

  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  // Check for existing email before hashing to fail fast with a clear message
  const existing = await db.query(
    'SELECT id FROM users WHERE email = $1',
    [normalizedEmail]
  );

  if (existing.rows.length > 0) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Explicitly select safe columns in RETURNING so password_hash is never returned
  const result = await db.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, created_at`,
    [trimmedName, normalizedEmail, passwordHash]
  );

  const user = result.rows[0];
  const token = createToken(user);

  return { token, user };
}

/**
 * Authenticates an existing user by email and password.
 */
async function login({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || typeof password !== 'string' || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const result = await db.query(
    'SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1',
    [normalizedEmail]
  );

  const row = result.rows[0];
  if (!row) {
    // Use a generic message so attackers cannot tell whether an email is registered
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, row.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  // Build a clean user object without password_hash
  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    created_at: row.created_at,
  };

  const token = createToken(user);

  return { token, user };
}

module.exports = {
  register,
  login,
};
