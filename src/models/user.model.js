const { SqlParams } = require('./sql');

// password_hash is left out, so it cannot reach a response or the audit log by accident.
const COLUMNS = 'id, name, email, role, status, created_at, updated_at';

class UserModel {
  constructor(db) {
    this.db = db;
  }

  async findAll({ status } = {}) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} FROM users WHERE $1::text IS NULL OR status = $1 ORDER BY created_at DESC, id`,
      [status ?? null]
    );
    return rows;
  }

  /** With { lock: true } the row cannot change until the transaction ends. */
  async findById(id, { lock = false } = {}) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} FROM users WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`, [id]
    );
    return rows[0];
  }

  /** For signing in: the only query that returns the password hash. */
  async findCredentials(email) {
    const { rows } = await this.db.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
    return rows[0];
  }

  /** Returns undefined when the email is already taken. */
  async create({ name, email, passwordHash, role }) {
    const { rows } = await this.db.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (email) DO NOTHING
      RETURNING ${COLUMNS}
    `, [name, email, passwordHash, role]);
    return rows[0];
  }

  async update(id, fields) {
    const params = new SqlParams();
    const changes = params.assignments(['name', 'role', 'status'], fields);
    const { rows } = await this.db.query(`
      UPDATE users SET ${[...changes, 'updated_at = now()'].join(', ')}
      WHERE id = ${params.add(id)}
      RETURNING ${COLUMNS}
    `, params.values);
    return rows[0];
  }

  async delete(id) {
    await this.db.query('DELETE FROM users WHERE id = $1', [id]);
  }

  /** Locks the active admins, so two of them cannot be removed at the same moment. */
  async lockActiveAdmins() {
    const { rows } = await this.db.query(
      `SELECT id FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id FOR UPDATE`
    );
    return rows.map((row) => row.id);
  }

  async hasRecords(id) {
    const { rows } = await this.db.query(
      'SELECT EXISTS (SELECT 1 FROM financial_records WHERE created_by = $1) AS found', [id]
    );
    return rows[0].found;
  }
}

module.exports = UserModel;
