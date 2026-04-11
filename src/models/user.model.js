const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { getDb } = require('../config/database');

class UserModel {
  constructor(db = null) {
    this.db = db || getDb();
  }

  findAll({ status } = {}) {
    let query = `SELECT id, name, email, role, status, created_at, updated_at FROM users`;
    const params = [];
    if (status) {
      query += ` WHERE status = ?`;
      params.push(status);
    }
    query += ` ORDER BY created_at DESC`;
    return this.db.prepare(query).all(...params);
  }

  findById(id) {
    return this.db.prepare(
      `SELECT id, name, email, role, status, created_at, updated_at FROM users WHERE id = ?`
    ).get(id);
  }

  findByEmail(email) {
    return this.db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);
  }

  create({ name, email, password, role = 'viewer' }) {
    const id = uuidv4();
    const hashed = bcrypt.hashSync(password, 12);
    this.db.prepare(`
      INSERT INTO users (id, name, email, password, role, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `).run(id, name, email, hashed, role);
    return this.findById(id);
  }

  update(id, fields) {
    const allowed = ['name', 'role', 'status'];
    const updates = Object.entries(fields)
      .filter(([k]) => allowed.includes(k))
      .map(([k]) => `${k} = ?`);

    if (updates.length === 0) return this.findById(id);

    updates.push(`updated_at = datetime('now')`);
    const values = Object.entries(fields)
      .filter(([k]) => allowed.includes(k))
      .map(([, v]) => v);

    this.db.prepare(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`
    ).run(...values, id);

    return this.findById(id);
  }

  delete(id) {
    const result = this.db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
    return result.changes > 0;
  }

  verifyPassword(plaintext, hashed) {
    return bcrypt.compareSync(plaintext, hashed);
  }
}

module.exports = UserModel;
