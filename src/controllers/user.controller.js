const UserService = require('../services/user.service');
const { success, created } = require('../utils/response');

class UserController {
  constructor(db = null) {
    this.service = new UserService(db);
  }

  getAll = (req, res, next) => {
    try {
      const users = this.service.getAll(req.query);
      return success(res, users, 'Users fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getById = (req, res, next) => {
    try {
      const user = this.service.getById(req.params.id);
      return success(res, user, 'User fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  create = (req, res, next) => {
    try {
      return created(res, this.service.create(req.body, req.user.id), 'User created successfully');
    } catch (err) {
      next(err);
    }
  };

  update = (req, res, next) => {
    try {
      const user = this.service.update(req.params.id, req.body, req.user.id);
      return success(res, user, 'User updated successfully');
    } catch (err) {
      next(err);
    }
  };

  delete = (req, res, next) => {
    try {
      this.service.delete(req.params.id, req.user.id);
      return success(res, null, 'User deleted successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = UserController;
