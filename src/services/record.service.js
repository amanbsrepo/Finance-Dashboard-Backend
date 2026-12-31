const { createHash } = require('crypto');
const AuditModel = require('../models/audit.model');
const IdempotencyModel = require('../models/idempotency.model');
const RecordModel = require('../models/record.model');
const { httpError } = require('../utils/errors');

const audit = (tx, actorId, action, entityId, before, after) =>
  new AuditModel(tx).add({ actorId, action, entity: 'record', entityId, before, after });

/** Reads a record and locks it, so the audit log always shows the value that was really replaced. */
async function lockRecord(records, id) {
  const record = await records.findById(id, { lock: true });
  if (!record) throw httpError(404, 'Financial record not found.');
  return record;
}

/** Each change and its audit entry share a transaction: both are saved, or neither is. */
class RecordService {
  constructor(db) {
    this.db = db;
    this.recordModel = new RecordModel(db);
  }

  getAll(filters) {
    return this.recordModel.findAll(filters);
  }

  async getById(id) {
    const record = await this.recordModel.findById(id);
    if (!record) throw httpError(404, 'Financial record not found.');
    return record;
  }

  /**
   * Creates a record. With an idempotency key, repeating the same request returns the
   * first result instead of creating a second record, even when both arrive together.
   */
  create(data, userId, idempotencyKey) {
    // The validator always returns fields in the same order, so equal requests hash equally.
    const requestHash = createHash('sha256').update(JSON.stringify(data)).digest('hex');

    return this.db.transaction(async (tx) => {
      const keys = new IdempotencyModel(tx);
      if (idempotencyKey) {
        const earlier = await keys.claim(userId, idempotencyKey, requestHash);
        if (earlier && earlier.request_hash !== requestHash) {
          throw httpError(422, 'This Idempotency-Key was already used for a different request.');
        }
        if (earlier) return { record: earlier.response, replayed: true };
      }

      const record = await new RecordModel(tx).create({ ...data, created_by: userId });
      await audit(tx, userId, 'create', record.id, null, record);
      if (idempotencyKey) await keys.saveResponse(userId, idempotencyKey, record);
      return { record, replayed: false };
    });
  }

  update(id, fields, userId) {
    return this.db.transaction(async (tx) => {
      const records = new RecordModel(tx);
      const before = await lockRecord(records, id);
      const after = await records.update(id, fields);
      await audit(tx, userId, 'update', id, before, after);
      return after;
    });
  }

  delete(id, userId) {
    return this.db.transaction(async (tx) => {
      const records = new RecordModel(tx);
      const before = await lockRecord(records, id);
      await records.softDelete(id);
      await audit(tx, userId, 'delete', id, before, null);
    });
  }
}

module.exports = RecordService;
