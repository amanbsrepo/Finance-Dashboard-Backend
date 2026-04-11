const { verifyToken } = require('../utils/jwt');
const { unauthorized, forbidden } = require('../utils/response');

/**
 * Verifies JWT and attaches user to req.user
 */
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized(res, 'No token provided. Please log in.');
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return unauthorized(res, 'Token expired. Please log in again.');
    }
    return unauthorized(res, 'Invalid token.');
  }
}

/**
 * Role-based access control middleware factory
 * Usage: authorize('admin') or authorize('admin', 'analyst')
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return unauthorized(res);
    }
    if (!roles.includes(req.user.role)) {
      return forbidden(res, `Access denied. Requires one of: ${roles.join(', ')}`);
    }
    next();
  };
}

/**
 * Allows a user to modify only their own resources, unless they are an admin
 */
function authorizeOwnerOrAdmin(paramKey = 'id') {
  return (req, res, next) => {
    const resourceId = req.params[paramKey];
    if (req.user.role === 'admin' || req.user.id === resourceId) {
      return next();
    }
    return forbidden(res, 'You can only access your own resources.');
  };
}

module.exports = { authenticate, authorize, authorizeOwnerOrAdmin };
