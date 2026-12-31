const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');
const { migrate } = require('../src/config/migrate');

const DIR = path.join(__dirname, '../src/config/migrations');
const FILES = fs.readdirSync(DIR).sort();
let db;
beforeEach(() => { db = new Database(':memory:'); db.pragma('foreign_keys = ON'); });
afterEach(() => db.close());

/** The tables as they were before migrations existed. */
function createOldDatabase() {
  db.exec(fs.readFileSync(path.join(DIR, '001_initial_schema.sql'), 'utf8'));
  db.exec(`INSERT INTO users (id, name, email, password, role) VALUES ('u1', 'A', 'a@test.com', 'x', 'admin')`);
  const insert = db.prepare(`INSERT INTO financial_records (id, amount, type, category, date, created_by, is_deleted)
    VALUES (?, ?, 'income', 'Sales', '2024-01-01', 'u1', ?)`);
  insert.run('r1', 0.1 + 0.2, 0);
  insert.run('r2', 1234.56, 0);
  insert.run('r3', 85000, 1);
}

it('builds a new database and then has nothing left to do', () => {
  expect(migrate(db)).toEqual(FILES);
  expect(migrate(db)).toEqual([]);
});

it('converts an existing database to paise without losing rows', () => {
  createOldDatabase();
  migrate(db);
  expect(db.prepare('SELECT id, amount_paise, is_deleted FROM financial_records ORDER BY id').all()).toEqual([
    { id: 'r1', amount_paise: 30, is_deleted: 0 },
    { id: 'r2', amount_paise: 123456, is_deleted: 0 },
    { id: 'r3', amount_paise: 8500000, is_deleted: 1 },
  ]);
  expect(db.pragma('foreign_key_check')).toEqual([]);
});

it('leaves the database unchanged when a migration fails', () => {
  createOldDatabase();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migrations-'));
  try {
    for (const name of FILES) fs.copyFileSync(path.join(DIR, name), path.join(dir, name));
    fs.writeFileSync(path.join(dir, '999_broken.sql'), 'CREATE TABLE half_done (id TEXT); SELECT * FROM missing;');
    expect(() => migrate(db, dir)).toThrow(/missing/);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
  expect(db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).pluck().all())
    .toEqual(['financial_records', 'users']);
  expect(db.prepare('SELECT COUNT(*) FROM financial_records').pluck().get()).toBe(3);
});
