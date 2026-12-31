const { createHash } = require('crypto');
const AuditModel = require('../models/audit.model');
const IdempotencyModel = require('../models/idempotency.model');
const RecordModel = require('../models/record.model');
const { getDb } = require('../config/database');
const { httpError } = require('../utils/errors');

class RecordService {
  constructor(db = null) {
    this.db = db || getDb();
    this.recordModel = new RecordModel(this.db);
    this.auditModel = new AuditModel(this.db);
    this.idempotencyModel = new IdempotencyModel(this.db);
  }

  getAll(filters) {
    return this.recordModel.findAll(filters);
  }

  getById(id) {
    const record = this.recordModel.findById(id);
    if (!record) throw httpError(404, 'Financial record not found.');
    return record;
  }

  /**
   * Creates a record. With an idempotency key, repeating the same request returns the
   * first result instead of creating a second record.
   */
  create(data, userId, idempotencyKey) {
    // The validator always returns fields in the same order, so equal requests hash equally.
    const requestHash = createHash('sha256').update(JSON.stringify(data)).digest('hex');

    return this.#write(() => {
      if (idempotencyKey) {
        const saved = this.idempotencyModel.find(userId, idempotencyKey);
        if (saved && saved.request_hash !== requestHash) {
          throw httpError(422, 'This Idempotency-Key was already used for a different request.');
        }
        if (saved) return { record: JSON.parse(saved.response), replayed: true };
      }

      const record = this.recordModel.create({ ...data, created_by: userId });
      this.#audit(userId, 'create', record.id, null, record);
      if (idempotencyKey) this.idempotencyModel.save(userId, idempotencyKey, requestHash, record);
      return { record, replayed: false };
    });
  }

  update(id, fields, userId) {
    return this.#write(() => {
      const before = this.getById(id);
      const after = this.recordModel.update(id, fields);
      this.#audit(userId, 'update', id, before, after);
      return after;
    });
  }

  delete(id, userId) {
    this.#write(() => {
      const before = this.getById(id);
      this.recordModel.softDelete(id);
      this.#audit(userId, 'delete', id, before, null);
    });
  }

  /** Runs the change and its audit entry together: both are saved, or neither is. */
  #write(work) {
    return this.db.transaction(work).immediate();
  }

  #audit(actorId, action, entityId, before, after) {
    this.auditModel.add({ actorId, action, entity: 'record', entityId, before, after });
  }
}

module.exports = RecordService;
