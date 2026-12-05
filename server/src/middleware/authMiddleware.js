const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

/**
 * Verifies the Bearer JWT in the Authorization header and attaches req.user.
 * Protected routes use this middleware so controllers know which user is making the request.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required.', 401));
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return next(new AppError('Authentication required.', 401));
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return next(new AppError('Server authentication is not configured.', 500));
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    // Attach user identity and role onto req.user so downstream handlers enforce ownership/RBAC
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role || 'patient',
    };
    return next();
  } catch (err) {
    return next(new AppError('Invalid or expired token.', 401));
  }
}

module.exports = authMiddleware;
