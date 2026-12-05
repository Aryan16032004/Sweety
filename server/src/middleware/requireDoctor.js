const AppError = require('../utils/AppError');

/**
 * Restricts a route to authenticated users with role === 'doctor'.
 * Must be placed after authMiddleware.
 */
function requireDoctor(req, res, next) {
  if (!req.user || req.user.role !== 'doctor') {
    return next(new AppError('Doctor access required.', 403));
  }
  return next();
}

module.exports = requireDoctor;
