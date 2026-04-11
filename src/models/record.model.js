const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../config/database');

class RecordModel {
  constructor(db = null) {
    this.db = db || getDb();
  }

  findAll({ type, category, dateFrom, dateTo, page = 1, limit = 20, includeDeleted = false } = {}) {
    const conditions = [];
    const params = [];

    if (!includeDeleted) {
      conditions.push(`r.is_deleted = 0`);
    }
    if (type)     { conditions.push(`r.type = ?`);      params.push(type); }
    if (category) { conditions.push(`r.category = ?`);  params.push(category); }
    if (dateFrom) { conditions.push(`r.date >= ?`);     params.push(dateFrom); }
    if (dateTo)   { conditions.push(`r.date <= ?`);     params.push(dateTo); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const rows = this.db.prepare(`
      SELECT r.*, u.name AS created_by_name
      FROM financial_records r
      LEFT JOIN users u ON r.created_by = u.id
      ${where}
      ORDER BY r.date DESC, r.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    const total = this.db.prepare(`
      SELECT COUNT(*) AS count FROM financial_records r ${where}
    `).get(...params).count;

    return {
      data: rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  findById(id) {
    return this.db.prepare(`
      SELECT r.*, u.name AS created_by_name
      FROM financial_records r
      LEFT JOIN users u ON r.created_by = u.id
      WHERE r.id = ? AND r.is_deleted = 0
    `).get(id);
  }

  create({ amount, type, category, date, description, created_by }) {
    const id = uuidv4();
    this.db.prepare(`
      INSERT INTO financial_records (id, amount, type, category, date, description, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, amount, type, category, date, description || null, created_by);
    return this.findById(id);
  }

  update(id, fields) {
    const allowed = ['amount', 'type', 'category', 'date', 'description'];
    const updates = Object.entries(fields)
      .filter(([k]) => allowed.includes(k))
      .map(([k]) => `${k} = ?`);

    if (updates.length === 0) return this.findById(id);

    updates.push(`updated_at = datetime('now')`);
    const values = Object.entries(fields)
      .filter(([k]) => allowed.includes(k))
      .map(([, v]) => v);

    this.db.prepare(
      `UPDATE financial_records SET ${updates.join(', ')} WHERE id = ? AND is_deleted = 0`
    ).run(...values, id);

    return this.findById(id);
  }

  softDelete(id) {
    const result = this.db.prepare(`
      UPDATE financial_records
      SET is_deleted = 1, updated_at = datetime('now')
      WHERE id = ? AND is_deleted = 0
    `).run(id);
    return result.changes > 0;
  }

  // ── Analytics ────────────────────────────────────────────────────────────────

  getSummary({ dateFrom, dateTo } = {}) {
    const conditions = [`is_deleted = 0`];
    const params = [];
    if (dateFrom) { conditions.push(`date >= ?`); params.push(dateFrom); }
    if (dateTo)   { conditions.push(`date <= ?`); params.push(dateTo); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const totals = this.db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses,
        COUNT(*) AS total_records
      FROM financial_records ${where}
    `).get(...params);

    totals.net_balance = totals.total_income - totals.total_expenses;
    return totals;
  }

  getCategoryBreakdown({ dateFrom, dateTo } = {}) {
    const conditions = [`is_deleted = 0`];
    const params = [];
    if (dateFrom) { conditions.push(`date >= ?`); params.push(dateFrom); }
    if (dateTo)   { conditions.push(`date <= ?`); params.push(dateTo); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    return this.db.prepare(`
      SELECT category, type,
        SUM(amount) AS total,
        COUNT(*)    AS count
      FROM financial_records ${where}
      GROUP BY category, type
      ORDER BY total DESC
    `).all(...params);
  }

  getMonthlyTrends({ year } = {}) {
    const conditions = [`is_deleted = 0`];
    const params = [];
    if (year) { conditions.push(`strftime('%Y', date) = ?`); params.push(String(year)); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    return this.db.prepare(`
      SELECT
        strftime('%Y-%m', date) AS month,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses,
        COUNT(*) AS count
      FROM financial_records ${where}
      GROUP BY month
      ORDER BY month ASC
    `).all(...params);
  }

  getRecentActivity(limit = 10) {
    return this.db.prepare(`
      SELECT r.*, u.name AS created_by_name
      FROM financial_records r
      LEFT JOIN users u ON r.created_by = u.id
      WHERE r.is_deleted = 0
      ORDER BY r.created_at DESC
      LIMIT ?
    `).all(limit);
  }
}

module.exports = RecordModel;
