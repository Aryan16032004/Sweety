const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');

// Load environment variables from the root sweety/.env file.
// We load it here as well as in index.js so tests that import app.js directly still get env vars.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const authRoutes = require('./routes/authRoutes');
const readingRoutes = require('./routes/readingRoutes');
const reportRoutes = require('./routes/reportRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const errorHandler = require('./middleware/errorHandler');

// We build and export the Express app separately from index.js (which calls app.listen).
// This lets Supertest import `app` directly in tests without starting a live network port.
const app = express();

// Allow requests from our React frontend (strip trailing slashes and support comma-separated origins)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);

// Parse incoming JSON request bodies into req.body
app.use(express.json());

// Health check route to confirm the server is up
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Authentication routes: POST /auth/register and POST /auth/login
app.use('/auth', authRoutes);

// Protected blood glucose reading routes
app.use('/readings', readingRoutes);

// Protected blood glucose report routes
app.use('/reports', reportRoutes);

// Protected doctor portal routes (requires role === 'doctor')
app.use('/doctor', doctorRoutes);

// Catch-all 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// Centralized error handler (must be registered last)
app.use(errorHandler);

module.exports = app;
