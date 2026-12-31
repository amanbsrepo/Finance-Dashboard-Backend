const fs = require('fs');
const os = require('os');
const path = require('path');
const { migrate } = require('../src/config/migrate');
const { openEmptySchema } = require('./helpers');

const DIR = path.join(__dirname, '../src/config/migrations');
const FILES = fs.readdirSync(DIR).sort();
let db, close;
beforeEach(async () => { ({ db, close } = await openEmptySchema()); });
afterEach(() => close());

const tables = async () => (await db.query(
  'SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() ORDER BY table_name'
)).rows.map((row) => row.table_name);

it('builds a new database and then has nothing left to do', async () => {
  expect(await migrate(db)).toEqual(FILES);
  expect(await migrate(db)).toEqual([]);
  expect(await tables()).toEqual(['audit_log', 'financial_records', 'idempotency_keys', 'schema_migrations', 'users']);
});

it('runs each migration once when several servers start together', async () => {
  const results = await Promise.all([migrate(db), migrate(db), migrate(db)]);
  expect(results.flat().sort()).toEqual(FILES);
});

it('leaves the database unchanged when a migration fails', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migrations-'));
  try {
    for (const name of FILES) fs.copyFileSync(path.join(DIR, name), path.join(dir, name));
    fs.writeFileSync(path.join(dir, '999_broken.sql'), 'CREATE TABLE half_done (id INT); SELECT * FROM missing;');
    await expect(migrate(db, dir)).rejects.toThrow(/missing/);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
  expect(await tables()).toEqual([]);
});
