const { SqlParams, paginate } = require('./sql');

class AuditModel {
  constructor(db) {
    this.db = db;
  }

  /** Call this inside the same transaction as the change it describes. */
  async add({ actorId, action, entity, entityId, before, after }) {
    await this.db.query(`
      INSERT INTO audit_log (actor_id, action, entity, entity_id, before, after)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [actorId, action, entity, entityId, before, after]);
  }

  async findAll({ entity, entityId, page, limit }) {
    const params = new SqlParams();
    const conditions = ['true'];
    if (entity)   conditions.push(`entity = ${params.add(entity)}`);
    if (entityId) conditions.push(`entity_id = ${params.add(entityId)}`);
    const where = `WHERE ${conditions.join(' AND ')}`;

    const count = await this.db.query(`SELECT COUNT(*)::int AS total FROM audit_log ${where}`, params.values);
    const list = await this.db.query(`
      SELECT id, actor_id, action, entity, entity_id, before, after, created_at
      FROM audit_log ${where}
      ORDER BY audit_log.id DESC
      LIMIT $${params.values.length + 1} OFFSET $${params.values.length + 2}
    `, [...params.values, limit, (page - 1) * limit]);
    const entries = list.rows.map((row) => ({ ...row, id: Number(row.id) }));
    return paginate(entries, count.rows[0].total, page, limit);
  }
}

module.exports = AuditModel;
