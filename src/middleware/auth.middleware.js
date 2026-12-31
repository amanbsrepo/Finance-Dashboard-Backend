const UserModel = require('../models/user.model');
const { verifyToken } = require('../utils/jwt');
const { unauthorized, forbidden } = require('../utils/response');

/**
 * Verifies the JWT and loads the account behind it.
 * The role and status come from the database, so changes apply to tokens that already exist.
 */
function createAuthenticate(db) {
  const users = new UserModel(db);

  return async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return unauthorized(res, 'No token provided. Please log in.');
    }

    let payload;
    try {
      payload = verifyToken(authHeader.slice('Bearer '.length));
    } catch (err) {
      return unauthorized(res, err.name === 'TokenExpiredError'
        ? 'Token expired. Please log in again.'
        : 'Invalid token.');
    }

    try {
      const user = await users.findById(payload.id);
      if (!user || user.status !== 'active') {
        return unauthorized(res, 'This account is no longer active.');
      }
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Role-based access control middleware factory
 * Usage: authorize('admin') or authorize('admin', 'analyst')
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return forbidden(res, `Access denied. Requires one of: ${roles.join(', ')}`);
    }
    next();
  };
}

module.exports = { createAuthenticate, authorize };
