/**
 * Centralized Express error-handling middleware.
 * Express knows this is an error handler because it takes 4 parameters: (err, req, res, next).
 * Always responds with consistent JSON: { error: "message" }.
 */
function errorHandler(err, req, res, next) {
  // Handle malformed JSON request bodies sent by a client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  // Fallback for PostgreSQL unique-constraint violations (e.g. race condition on duplicate email)
  if (err.code === '23505') {
    return res.status(409).json({ error: 'This record already exists.' });
  }

  // Known operational errors thrown via AppError
  if (err.isOperational) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Unexpected bugs or database outages: log full details on server, hide internals from client
  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
}

module.exports = errorHandler;
