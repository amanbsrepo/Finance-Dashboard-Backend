const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Applies new migration files in name order and returns the names it applied.
 * All of them run in one transaction, so a failure leaves the database as it was.
 */
function migrate(db, dir = MIGRATIONS_DIR) {
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.sql')).sort();

  return db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);
    const applied = new Set(db.prepare('SELECT name FROM schema_migrations').pluck().all());
    const pending = files.filter((name) => !applied.has(name));

    for (const name of pending) {
      db.exec(fs.readFileSync(path.join(dir, name), 'utf8'));
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(name);
    }
    return pending;
  }).immediate();
}

module.exports = { migrate };
