/**
 * Custom error class for expected application errors (validation, auth, not found, etc.).
 * Carrying an HTTP statusCode lets the centralized error handler return the right status.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

module.exports = AppError;
