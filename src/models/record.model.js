const { randomUUID } = require('crypto');
const { getDb } = require('../config/database');
const { toPaise, toRupees } = require('../utils/money');

const SELECT_RECORD = `
  SELECT r.*, u.name AS created_by_name
  FROM financial_records r
  JOIN users u ON r.created_by = u.id
`;

/** Rows hold paise. Everything that leaves this file is in rupees. */
function toRecord(row) {
  if (!row) return undefined;
  const { amount_paise, is_deleted, ...rest } = row;
  return { ...rest, amount: toRupees(amount_paise) };
}

/** Builds the WHERE clause that lists and totals share. Deleted rows are always left out. */
function buildWhere({ type, category, dateFrom, dateTo, year } = {}) {
  const conditions = ['is_deleted = 0'];
  const params = [];
  const add = (sql, value) => {
    if (value !== undefined) {
      conditions.push(sql);
      params.push(value);
    }
  };
  add('type = ?', type);
  add('category = ?', category);
  add('date >= ?', dateFrom);
  add('date <= ?', dateTo);
  add(`strftime('%Y', date) = ?`, year && String(year));
  return { where: `WHERE ${conditions.join(' AND ')}`, params };
}

class RecordModel {
  constructor(db = null) {
    this.db = db || getDb();
  }

  findAll({ page = 1, limit = 20, ...filters } = {}) {
    const { where, params } = buildWhere(filters);
    const rows = this.db.prepare(`
      ${SELECT_RECORD} ${where}
      ORDER BY r.date DESC, r.created_at DESC, r.id
      LIMIT ? OFFSET ?
    `).all(...params, limit, (page - 1) * limit);
    const total = this.db.prepare(`SELECT COUNT(*) FROM financial_records ${where}`).pluck().get(...params);

    return {
      data: rows.map(toRecord),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  findById(id) {
    return toRecord(this.db.prepare(`${SELECT_RECORD} WHERE r.id = ? AND r.is_deleted = 0`).get(id));
  }

  create({ amount, type, category, date, description, created_by }) {
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO financial_records (id, amount_paise, type, category, date, description, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, toPaise(amount), type, category, date, description ?? null, created_by);
    return this.findById(id);
  }

  update(id, { amount, ...fields }) {
    const values = { ...fields };
    if (amount !== undefined) values.amount_paise = toPaise(amount);

    const columns = ['amount_paise', 'type', 'category', 'date', 'description']
      .filter((column) => values[column] !== undefined);
    if (columns.length > 0) {
      this.db.prepare(`
        UPDATE financial_records
        SET ${columns.map((column) => `${column} = ?`).join(', ')}, updated_at = datetime('now')
        WHERE id = ? AND is_deleted = 0
      `).run(...columns.map((column) => values[column]), id);
    }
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

  getSummary(filters) {
    const { where, params } = buildWhere(filters);
    const row = this.db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount_paise END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_paise END), 0) AS expenses,
        COUNT(*) AS count
      FROM financial_records ${where}
    `).get(...params);

    return {
      total_income: toRupees(row.income),
      total_expenses: toRupees(row.expenses),
      net_balance: toRupees(row.income - row.expenses),
      total_records: row.count,
    };
  }

  getCategoryBreakdown(filters) {
    const { where, params } = buildWhere(filters);
    return this.db.prepare(`
      SELECT category, type, SUM(amount_paise) AS total, COUNT(*) AS count
      FROM financial_records ${where}
      GROUP BY category, type
      ORDER BY total DESC
    `).all(...params).map((row) => ({ ...row, total: toRupees(row.total) }));
  }

  getMonthlyTrends(filters) {
    const { where, params } = buildWhere(filters);
    return this.db.prepare(`
      SELECT
        strftime('%Y-%m', date) AS month,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount_paise END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_paise END), 0) AS expenses,
        COUNT(*) AS count
      FROM financial_records ${where}
      GROUP BY month
      ORDER BY month ASC
    `).all(...params).map((row) => ({
      month: row.month,
      income: toRupees(row.income),
      expenses: toRupees(row.expenses),
      net: toRupees(row.income - row.expenses),
      count: row.count,
    }));
  }

  getRecentActivity(limit = 10) {
    return this.db.prepare(`
      ${SELECT_RECORD}
      WHERE r.is_deleted = 0
      ORDER BY r.created_at DESC, r.rowid DESC
      LIMIT ?
    `).all(limit).map(toRecord);
  }
}

module.exports = RecordModel;
