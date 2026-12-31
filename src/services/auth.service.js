const UserModel = require('../models/user.model');
const UserService = require('./user.service');
const { httpError } = require('../utils/errors');
const { signToken } = require('../utils/jwt');

class AuthService {
  constructor(db = null) {
    this.userModel = new UserModel(db);
    this.userService = new UserService(db);
  }

  /** Public signup. Only an admin can hand out other roles. */
  register({ name, email, password }) {
    const user = this.userService.create({ name, email, password, role: 'viewer' });
    return { user, token: signToken({ id: user.id }) };
  }

  login({ email, password }) {
    const user = this.userModel.findByEmail(email);
    if (!user || !this.userModel.verifyPassword(password, user.password)) {
      throw httpError(401, 'Invalid email or password.');
    }
    if (user.status !== 'active') {
      throw httpError(403, 'Your account has been deactivated. Contact an administrator.');
    }

    const { password: _, ...safeUser } = user;
    return { user: safeUser, token: signToken({ id: user.id }) };
  }
}

module.exports = AuthService;
