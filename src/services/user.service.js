const AuditModel = require('../models/audit.model');
const UserModel = require('../models/user.model');
const { httpError } = require('../utils/errors');
const { hashPassword } = require('../utils/password');

const audit = (tx, actorId, action, entityId, before, after) =>
  new AuditModel(tx).add({ actorId, action, entity: 'user', entityId, before, after });

async function lockUser(users, id) {
  const user = await users.findById(id, { lock: true });
  if (!user) throw httpError(404, 'User not found.');
  return user;
}

/** Each change and its audit entry share a transaction: both are saved, or neither is. */
class UserService {
  constructor(db) {
    this.db = db;
    this.userModel = new UserModel(db);
  }

  getAll(filters) {
    return this.userModel.findAll(filters);
  }

  async getById(id) {
    const user = await this.userModel.findById(id);
    if (!user) throw httpError(404, 'User not found.');
    return user;
  }

  /** actorId is empty when people sign up themselves. */
  async create({ name, email, password, role }, actorId = null) {
    // Hashing is slow on purpose, so it happens before a database connection is taken.
    const passwordHash = await hashPassword(password);
    return this.db.transaction(async (tx) => {
      const user = await new UserModel(tx).create({ name, email, passwordHash, role });
      if (!user) throw httpError(409, 'An account with this email already exists.');
      await audit(tx, actorId || user.id, 'create', user.id, null, user);
      return user;
    });
  }

  update(id, fields, actorId) {
    return this.db.transaction(async (tx) => {
      const users = new UserModel(tx);
      const admins = await users.lockActiveAdmins();
      const before = await lockUser(users, id);
      const after = await users.update(id, fields);

      const staysAdmin = after.role === 'admin' && after.status === 'active';
      if (!staysAdmin && admins.length === 1 && admins[0] === id) {
        throw httpError(409, 'The last active admin cannot be demoted or deactivated.');
      }
      await audit(tx, actorId, 'update', id, before, after);
      return after;
    });
  }

  async delete(id, actorId) {
    if (id === actorId) throw httpError(400, 'You cannot delete your own account.');
    await this.db.transaction(async (tx) => {
      const users = new UserModel(tx);
      const admins = await users.lockActiveAdmins();
      // Another admin may have removed the caller's rights a moment ago.
      if (!admins.includes(actorId)) throw httpError(403, 'Only an active admin can delete users.');

      // The lock also stops new records from being added to this user.
      const before = await lockUser(users, id);
      if (await users.hasRecords(id)) {
        throw httpError(409, 'This user has financial records. Deactivate the account instead.');
      }
      await users.delete(id);
      await audit(tx, actorId, 'delete', id, before, null);
    });
  }
}

module.exports = UserService;
