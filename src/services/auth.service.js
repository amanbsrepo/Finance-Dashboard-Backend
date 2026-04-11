const UserModel = require('../models/user.model');
const { signToken } = require('../utils/jwt');

class AuthService {
  constructor(db = null) {
    this.userModel = new UserModel(db);
  }

  register({ name, email, password, role }) {
    const existing = this.userModel.findByEmail(email);
    if (existing) {
      const err = new Error('An account with this email already exists.');
      err.statusCode = 409;
      err.expose = true;
      throw err;
    }

    const user = this.userModel.create({ name, email, password, role });
    const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    return { user, token };
  }

  login({ email, password }) {
    const user = this.userModel.findByEmail(email);
    if (!user) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.expose = true;
      throw err;
    }

    if (user.status === 'inactive') {
      const err = new Error('Your account has been deactivated. Contact an administrator.');
      err.statusCode = 403;
      err.expose = true;
      throw err;
    }

    const valid = this.userModel.verifyPassword(password, user.password);
    if (!valid) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.expose = true;
      throw err;
    }

    const { password: _, ...safeUser } = user;
    const token = signToken({ id: safeUser.id, email: safeUser.email, role: safeUser.role, name: safeUser.name });
    return { user: safeUser, token };
  }

  getProfile(userId) {
    const user = this.userModel.findById(userId);
    if (!user) {
      const err = new Error('User not found.');
      err.statusCode = 404;
      err.expose = true;
      throw err;
    }
    return user;
  }
}

module.exports = AuthService;
