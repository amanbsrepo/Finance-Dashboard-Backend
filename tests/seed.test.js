const { getTestDb } = require('../src/config/database');
const { seed } = require('../src/config/seed');

let db;
beforeEach(() => { db = getTestDb(); });
afterEach(() => db.close());
const count = () => db.prepare('SELECT COUNT(*) FROM financial_records').pluck().get();

it('fills an empty database once', () => {
  seed(db);
  expect(count()).toBe(10);
  expect(() => seed(db)).toThrow(/already has users/);
  expect(count()).toBe(10);
});

it('refuses to create public passwords in production', () => {
  process.env.NODE_ENV = 'production';
  try {
    expect(() => seed(db)).toThrow(/production/);
  } finally {
    process.env.NODE_ENV = 'test';
  }
  expect(count()).toBe(0);
});
