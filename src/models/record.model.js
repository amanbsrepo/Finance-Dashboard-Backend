const { SqlParams, paginate } = require('./sql');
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
  const params = new SqlParams();
  const conditions = ['NOT is_deleted'];
  if (type)     conditions.push(`type = ${params.add(type)}`);
  if (category) conditions.push(`category = ${params.add(category)}`);
  if (dateFrom) conditions.push(`date >= ${params.add(dateFrom)}`);
  if (dateTo)   conditions.push(`date <= ${params.add(dateTo)}`);
  if (year)     conditions.push(`date BETWEEN ${params.add(`${year}-01-01`)} AND ${params.add(`${year}-12-31`)}`);
  return { where: `WHERE ${conditions.join(' AND ')}`, params };
}

const INCOME_AND_EXPENSES = `
  COALESCE(SUM(amount_paise) FILTER (WHERE type = 'income'), 0)  AS income,
  COALESCE(SUM(amount_paise) FILTER (WHERE type = 'expense'), 0) AS expenses,
  COUNT(*)::int AS count
`;

class RecordModel {
  constructor(db) {
    this.db = db;
  }

  async findAll({ page, limit, ...filters }) {
    const { where, params } = buildWhere(filters);
    const count = await this.db.query(
      `SELECT COUNT(*)::int AS total FROM financial_records ${where}`, params.values
    );
    const list = await this.db.query(`
      ${SELECT_RECORD} ${where}
      ORDER BY r.date DESC, r.created_at DESC, r.id
      LIMIT $${params.values.length + 1} OFFSET $${params.values.length + 2}
    `, [...params.values, limit, (page - 1) * limit]);
    return paginate(list.rows.map(toRecord), count.rows[0].total, page, limit);
  }

  /** With { lock: true } the row cannot change until the transaction ends. */
  async findById(id, { lock = false } = {}) {
    const { rows } = await this.db.query(
      `${SELECT_RECORD} WHERE r.id = $1 AND NOT r.is_deleted ${lock ? 'FOR UPDATE OF r' : ''}`, [id]
    );
    return toRecord(rows[0]);
  }

  async create({ amount, type, category, date, description, created_by }) {
    const { rows } = await this.db.query(`
      INSERT INTO financial_records (amount_paise, type, category, date, description, created_by)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id
    `, [toPaise(amount), type, category, date, description ?? null, created_by]);
    return this.findById(rows[0].id);
  }

  async update(id, { amount, ...fields }) {
    const params = new SqlParams();
    const changes = params.assignments(['amount_paise', 'type', 'category', 'date', 'description'], {
      ...fields,
      amount_paise: amount === undefined ? undefined : toPaise(amount),
    });
    await this.db.query(`
      UPDATE financial_records SET ${[...changes, 'updated_at = now()'].join(', ')}
      WHERE id = ${params.add(id)}
    `, params.values);
    return this.findById(id);
  }

  async softDelete(id) {
    await this.db.query('UPDATE financial_records SET is_deleted = true, updated_at = now() WHERE id = $1', [id]);
  }

  // ── Analytics ────────────────────────────────────────────────────────────────

  async getSummary(filters) {
    const { where, params } = buildWhere(filters);
    const { rows: [row] } = await this.db.query(
      `SELECT ${INCOME_AND_EXPENSES} FROM financial_records ${where}`, params.values
    );
    return {
      total_income: toRupees(row.income),
      total_expenses: toRupees(row.expenses),
      net_balance: toRupees(row.income - row.expenses),
      total_records: row.count,
    };
  }

  async getCategoryBreakdown(filters) {
    const { where, params } = buildWhere(filters);
    const { rows } = await this.db.query(`
      SELECT category, type, SUM(amount_paise) AS total, COUNT(*)::int AS count
      FROM financial_records ${where}
      GROUP BY category, type
      ORDER BY SUM(amount_paise) DESC, category
    `, params.values);
    return rows.map((row) => ({ ...row, total: toRupees(row.total) }));
  }

  async getMonthlyTrends(filters) {
    const { where, params } = buildWhere(filters);
    const { rows } = await this.db.query(`
      SELECT to_char(date, 'YYYY-MM') AS month, ${INCOME_AND_EXPENSES}
      FROM financial_records ${where}
      GROUP BY month
      ORDER BY month
    `, params.values);
    return rows.map((row) => ({
      month: row.month,
      income: toRupees(row.income),
      expenses: toRupees(row.expenses),
      net: toRupees(row.income - row.expenses),
      count: row.count,
    }));
  }

  async getRecentActivity(limit) {
    const { rows } = await this.db.query(`
      ${SELECT_RECORD}
      WHERE NOT r.is_deleted
      ORDER BY r.created_at DESC, r.id
      LIMIT $1
    `, [limit]);
    return rows.map(toRecord);
  }
}

module.exports = RecordModel;
