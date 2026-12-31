const AuditModel = require('../models/audit.model');
const UserModel = require('../models/user.model');
const { getDb } = require('../config/database');
const { httpError } = require('../utils/errors');

class UserService {
  constructor(db = null) {
    this.db = db || getDb();
    this.userModel = new UserModel(this.db);
    this.auditModel = new AuditModel(this.db);
  }

  getAll(filters) {
    return this.userModel.findAll(filters);
  }

  getById(id) {
    const user = this.userModel.findById(id);
    if (!user) throw httpError(404, 'User not found.');
    return user;
  }

  /** actorId is empty when people sign up themselves. */
  create(data, actorId = null) {
    return this.#write(() => {
      if (this.userModel.findByEmail(data.email)) {
        throw httpError(409, 'An account with this email already exists.');
      }
      const user = this.userModel.create(data);
      this.#audit(actorId || user.id, 'create', user.id, null, user);
      return user;
    });
  }

  update(id, fields, actorId) {
    return this.#write(() => {
      const before = this.getById(id);
      const after = this.userModel.update(id, fields);
      if (this.userModel.countActiveAdmins() === 0) {
        throw httpError(409, 'The last active admin cannot be demoted or deactivated.');
      }
      this.#audit(actorId, 'update', id, before, after);
      return after;
    });
  }

  delete(id, actorId) {
    if (id === actorId) throw httpError(400, 'You cannot delete your own account.');
    this.#write(() => {
      const before = this.getById(id);
      if (this.userModel.hasRecords(id)) {
        throw httpError(409, 'This user has financial records. Deactivate the account instead.');
      }
      this.userModel.delete(id);
      this.#audit(actorId, 'delete', id, before, null);
    });
  }

  #write(work) {
    return this.db.transaction(work).immediate();
  }

  #audit(actorId, action, entityId, before, after) {
    this.auditModel.add({ actorId, action, entity: 'user', entityId, before, after });
  }
}

module.exports = UserService;
