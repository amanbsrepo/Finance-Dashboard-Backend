const request = require('supertest');
const createApp = require('../src/app');
const UserModel = require('../src/models/user.model');
const { getTestDb } = require('../src/config/database');

const PASSWORD = 'Passw0rd!';

/** Builds an isolated app with one signed-in user per role. */
async function setup() {
  const db = getTestDb();
  const app = createApp(db);
  const users = new UserModel(db);
  const accounts = {};

  for (const role of ['admin', 'analyst', 'viewer']) {
    const email = `${role}@test.com`;
    const user = users.create({ name: `Test ${role}`, email, password: PASSWORD, role });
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

  return { db, app, accounts, as };
}

const record = (overrides = {}) => ({
  amount: 100, type: 'income', category: 'Sales', date: '2024-03-15', ...overrides,
});

module.exports = { setup, record, PASSWORD };
