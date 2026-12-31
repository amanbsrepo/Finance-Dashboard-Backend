const { Pool, types } = require('pg');

// Keep DATE as the text 'YYYY-MM-DD'. A JavaScript Date would shift it by the server's time zone.
types.setTypeParser(types.builtins.DATE, (value) => value);

class Database {
  constructor(options) {
    this.pool = new Pool({ max: 10, connectionTimeoutMillis: 5000, ...options });
    // Without a listener, losing an idle connection would stop the whole process.
    this.pool.on('error', (err) => console.error('[Database] Idle connection lost:', err.message));
  }

  query(sql, params) {
    return this.pool.query(sql, params);
  }

  /**
   * Runs work(tx) in one transaction. It commits when work finishes and rolls back when it throws.
   * Inside the work, use tx for every query. tx.transaction() joins the same transaction.
   */
  async transaction(work) {
    const client = await this.pool.connect();
    const tx = {
      query: (sql, params) => client.query(sql, params),
      transaction: (inner) => inner(tx),
    };
    let broken;
    try {
      await client.query('BEGIN');
      const result = await work(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch((rollbackError) => { broken = rollbackError; });
      throw err;
    } finally {
      client.release(broken); // A connection that cannot roll back is closed, not reused.
    }
  }

  close() {
    return this.pool.end();
  }
}

/** Opens the database named by DATABASE_URL. */
function openDatabase() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set.');
  return new Database({ connectionString: process.env.DATABASE_URL });
}

module.exports = { Database, openDatabase };
