const { openTestDb } = require('./helpers');
const { seed } = require('../src/config/seed');

let db, close;
beforeEach(async () => { ({ db, close } = await openTestDb()); });
afterEach(() => close());
const count = async () => (await db.query('SELECT COUNT(*)::int AS n FROM financial_records')).rows[0].n;

it('fills an empty database once', async () => {
  await seed(db);
  expect(await count()).toBe(10);
  await expect(seed(db)).rejects.toThrow(/already has users/);
  expect(await count()).toBe(10);
});

it('refuses to create public passwords in production', async () => {
  process.env.NODE_ENV = 'production';
  try {
    await expect(seed(db)).rejects.toThrow(/production/);
  } finally {
    process.env.NODE_ENV = 'test';
  }
  expect(await count()).toBe(0);
});
