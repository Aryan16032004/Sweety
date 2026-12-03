const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');

// Load environment variables from the root sweety/.env file.
// We load it here as well as in index.js so tests that import app.js directly still get env vars.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// We build and export the Express app separately from index.js (which calls app.listen).
// This lets Supertest import `app` directly in tests without starting a live network port.
const app = express();

// Allow requests from our React frontend
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);

// Parse incoming JSON request bodies into req.body
app.use(express.json());

// Health check route to confirm the server is up
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Catch-all 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// Global error handler (Express recognizes 4 parameters as an error-handling middleware)
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error.',
  });
});

module.exports = app;
