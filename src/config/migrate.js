const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const LOCK_ID = 727001; // Any fixed number works. It only has to be the same in every server.

/**
 * Applies new migration files in name order and returns the names it applied.
 * All of them run in one transaction, so a failure leaves the database as it was.
 */
function migrate(db, dir = MIGRATIONS_DIR) {
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.sql')).sort();

  return db.transaction(async (tx) => {
    // Servers that start together take turns.
    await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    await tx.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    const { rows } = await tx.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((row) => row.name));
    const pending = files.filter((name) => !applied.has(name));

    for (const name of pending) {
      await tx.query(fs.readFileSync(path.join(dir, name), 'utf8'));
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    }
    return pending;
  });
}

module.exports = { migrate };
