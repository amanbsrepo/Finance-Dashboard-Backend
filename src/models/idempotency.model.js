class IdempotencyModel {
  constructor(db) {
    this.db = db;
  }

  /**
   * Reserves a key and returns undefined, or returns the earlier request that used it.
   * If another transaction is using the key right now, PostgreSQL waits for it to finish.
   */
  async claim(userId, key, requestHash) {
    const { rowCount } = await this.db.query(`
      INSERT INTO idempotency_keys (user_id, key, request_hash) VALUES ($1, $2, $3)
      ON CONFLICT DO NOTHING
    `, [userId, key, requestHash]);
    if (rowCount === 1) return undefined;

    const { rows } = await this.db.query(
      'SELECT request_hash, response FROM idempotency_keys WHERE user_id = $1 AND key = $2', [userId, key]
    );
    return rows[0];
  }

  async saveResponse(userId, key, response) {
    await this.db.query(
      'UPDATE idempotency_keys SET response = $3 WHERE user_id = $1 AND key = $2', [userId, key, response]
    );
  }
}

module.exports = IdempotencyModel;
