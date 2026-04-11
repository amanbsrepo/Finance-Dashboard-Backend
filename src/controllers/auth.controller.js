const AuthService = require('../services/auth.service');
const { success, created } = require('../utils/response');

class AuthController {
  constructor(db = null) {
    this.service = new AuthService(db);
  }

  register = (req, res, next) => {
    try {
      const result = this.service.register(req.body);
      return created(res, result, 'Account created successfully');
    } catch (err) {
      next(err);
    }
  };

  login = (req, res, next) => {
    try {
      const result = this.service.login(req.body);
      return success(res, result, 'Logged in successfully');
    } catch (err) {
      next(err);
    }
  };

  me = (req, res, next) => {
    try {
      const user = this.service.getProfile(req.user.id);
      return success(res, user, 'Profile fetched');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = AuthController;
