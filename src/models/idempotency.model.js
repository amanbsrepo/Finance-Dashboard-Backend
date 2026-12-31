const { getDb } = require('../config/database');

class IdempotencyModel {
  constructor(db = null) {
    this.db = db || getDb();
  }

  find(userId, key) {
    return this.db.prepare('SELECT request_hash, response FROM idempotency_keys WHERE user_id = ? AND key = ?')
      .get(userId, key);
  }

  save(userId, key, requestHash, response) {
    this.db.prepare('INSERT INTO idempotency_keys (user_id, key, request_hash, response) VALUES (?, ?, ?, ?)')
      .run(userId, key, requestHash, JSON.stringify(response));
  }
}

module.exports = IdempotencyModel;
