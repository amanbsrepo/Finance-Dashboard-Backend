const UserModel = require('../models/user.model');
const UserService = require('./user.service');
const { httpError } = require('../utils/errors');
const { signToken } = require('../utils/jwt');
const { verifyPassword } = require('../utils/password');

class AuthService {
  constructor(db) {
    this.userModel = new UserModel(db);
    this.userService = new UserService(db);
  }

  /** Public signup. Only an admin can hand out other roles. */
  async register({ name, email, password }) {
    const user = await this.userService.create({ name, email, password, role: 'viewer' });
    return { user, token: signToken({ id: user.id }) };
  }

  async login({ email, password }) {
    const credentials = await this.userModel.findCredentials(email);
    if (!credentials || !(await verifyPassword(password, credentials.password_hash))) {
      throw httpError(401, 'Invalid email or password.');
    }
    const user = await this.userService.getById(credentials.id);
    if (user.status !== 'active') {
      throw httpError(403, 'Your account has been deactivated. Contact an administrator.');
    }
    return { user, token: signToken({ id: user.id }) };
  }
}

module.exports = AuthService;
