const UserService = require('../services/user.service');
const { success, created } = require('../utils/response');

class UserController {
  constructor(db) {
    this.service = new UserService(db);
  }

  getAll = async (req, res, next) => {
    try {
      const users = await this.service.getAll(req.query);
      return success(res, users, 'Users fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getById = async (req, res, next) => {
    try {
      const user = await this.service.getById(req.params.id);
      return success(res, user, 'User fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  create = async (req, res, next) => {
    try {
      return created(res, await this.service.create(req.body, req.user.id), 'User created successfully');
    } catch (err) {
      next(err);
    }
  };

  update = async (req, res, next) => {
    try {
      const user = await this.service.update(req.params.id, req.body, req.user.id);
      return success(res, user, 'User updated successfully');
    } catch (err) {
      next(err);
    }
  };

  delete = async (req, res, next) => {
    try {
      await this.service.delete(req.params.id, req.user.id);
      return success(res, null, 'User deleted successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = UserController;
