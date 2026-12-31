const { randomUUID } = require('crypto');
const request = require('supertest');
const createApp = require('../src/app');
const { Database } = require('../src/config/database');
const { migrate } = require('../src/config/migrate');
const UserService = require('../src/services/user.service');

const PASSWORD = 'Passw0rd!';

/**
 * Opens a new, empty PostgreSQL schema, so tests never share data and can run side by side.
 * close() deletes the schema.
 */
async function openEmptySchema() {
  const schema = `test_${randomUUID().replaceAll('-', '')}`;
  const db = new Database({
    connectionString: process.env.TEST_DATABASE_URL,
    options: `-c search_path=${schema}`,
    application_name: schema,
    max: 6,
  });
  await db.query(`CREATE SCHEMA ${schema}`);
  return {
    db,
    close: async () => {
      await db.query(`DROP SCHEMA ${schema} CASCADE`);
      await db.close();
    },
  };
}

async function openTestDb() {
  const { db, close } = await openEmptySchema();
  await migrate(db);
  return { db, close };
}

/** Builds an isolated app with one signed-in user per role. */
async function setup() {
  const { db, close } = await openTestDb();
  const app = createApp(db);
  const users = new UserService(db);
  const accounts = {};

  for (const role of ['admin', 'analyst', 'viewer']) {
    const email = `${role}@test.com`;
    const user = await users.create({ name: `Test ${role}`, email, password: PASSWORD, role });
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    accounts[role] = { id: user.id, email, token: res.body.data.token };
  }

  /** as('admin').get('/api/users') sends the request with that role's token. */
  const as = (role) => Object.fromEntries(
    ['get', 'post', 'patch', 'delete'].map((method) => [
      method,
      (url) => request(app)[method](url).set('Authorization', `Bearer ${accounts[role].token}`),
    ])
  );

  return { db, close, app, accounts, as };
}

const record = (overrides = {}) => ({
  amount: 100, type: 'income', category: 'Sales', date: '2024-03-15', ...overrides,
});

module.exports = { openEmptySchema, openTestDb, setup, record, PASSWORD };
