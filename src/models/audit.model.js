const { getDb } = require('../config/database');

const toJson = (value) => (value ? JSON.stringify(value) : null);

class AuditModel {
  constructor(db = null) {
    this.db = db || getDb();
  }

  /** Call this inside the same transaction as the change it describes. */
  add({ actorId, action, entity, entityId, before, after }) {
    this.db.prepare(`
      INSERT INTO audit_log (actor_id, action, entity, entity_id, before, after)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(actorId, action, entity, entityId, toJson(before), toJson(after));
  }

  findAll({ entity, entityId, page, limit }) {
    const conditions = [];
    const params = [];
    if (entity)   { conditions.push('entity = ?');    params.push(entity); }
    if (entityId) { conditions.push('entity_id = ?'); params.push(entityId); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = this.db.prepare(`SELECT * FROM audit_log ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, (page - 1) * limit);
    const total = this.db.prepare(`SELECT COUNT(*) FROM audit_log ${where}`).pluck().get(...params);

    return {
      data: rows.map((row) => ({ ...row, before: JSON.parse(row.before), after: JSON.parse(row.after) })),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }
}

module.exports = AuditModel;
