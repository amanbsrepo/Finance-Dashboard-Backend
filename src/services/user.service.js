const UserModel = require('../models/user.model');

class UserService {
  constructor(db = null) {
    this.userModel = new UserModel(db);
  }

  getAll(filters) {
    return this.userModel.findAll(filters);
  }

  getById(id) {
    const user = this.userModel.findById(id);
    if (!user) {
      const err = new Error('User not found.');
      err.statusCode = 404;
      err.expose = true;
      throw err;
    }
    return user;
  }

  update(id, fields) {
    this.getById(id); // throws 404 if not exists
    return this.userModel.update(id, fields);
  }

  delete(id, requesterId) {
    if (id === requesterId) {
      const err = new Error('You cannot delete your own account.');
      err.statusCode = 400;
      err.expose = true;
      throw err;
    }
    this.getById(id); // throws 404 if not exists
    return this.userModel.delete(id);
  }
}

module.exports = UserService;
