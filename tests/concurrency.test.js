const request = require('supertest');
const { setup, record, PASSWORD } = require('./helpers');

let ctx;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.close());

const statuses = (results) => results.map((res) => res.status).sort();

/** Waits until this many queries in the test's own schema are blocked by a lock. */
async function waitForBlocked(count) {
  for (let i = 0; i < 200; i += 1) {
    const { rows } = await ctx.db.query(`
      SELECT COUNT(*)::int AS n FROM pg_locks l
      JOIN pg_stat_activity a USING (pid)
      WHERE NOT l.granted AND a.application_name = $1
    `, [ctx.db.pool.options.application_name]);
    if (rows[0].n >= count) return;
    await new Promise((resolve) => { setTimeout(resolve, 10); });
  }
  throw new Error(`Expected ${count} blocked queries`);
}

/** Holds a lock until all requests are waiting for it, so they really do overlap. */
async function runTogether(lockSql, params, requests) {
  let running;
  await ctx.db.transaction(async (tx) => {
    await tx.query(lockSql, params);
    running = Promise.all(requests.map((send) => send().then()));
    await waitForBlocked(requests.length);
  });
  return running;
}

it('two admins cannot demote each other and leave no admin', async () => {
  const { admin, analyst } = ctx.accounts;
  await ctx.as('admin').patch(`/api/users/${analyst.id}`).send({ role: 'admin' }).expect(200);

  const results = await runTogether('SELECT id FROM users FOR UPDATE', [], [
    () => ctx.as('admin').patch(`/api/users/${analyst.id}`).send({ role: 'viewer' }),
    () => ctx.as('analyst').patch(`/api/users/${admin.id}`).send({ role: 'viewer' }),
  ]);

  expect(statuses(results)).toEqual([200, 409]);
  const { rows } = await ctx.db.query(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'`);
  expect(rows[0].n).toBe(1);
});

it('overlapping requests with one key create one record', async () => {
  const send = () => ctx.as('analyst').post('/api/records').set('Idempotency-Key', 'same-key-1').send(record());
  const results = await runTogether('LOCK TABLE idempotency_keys IN EXCLUSIVE MODE', [], [send, send, send]);

  expect(statuses(results)).toEqual([201, 201, 201]);
  expect(new Set(results.map((res) => res.body.data.id)).size).toBe(1);
  expect(results.filter((res) => res.headers['idempotency-replayed']).length).toBe(2);
});

it('overlapping edits each log the value they replaced', async () => {
  const { id } = (await ctx.as('analyst').post('/api/records').send(record({ amount: 1 })).expect(201)).body.data;
  const edit = (amount) => () => ctx.as('analyst').patch(`/api/records/${id}`).send({ amount });
  const results = await runTogether(
    'SELECT id FROM financial_records WHERE id = $1 FOR UPDATE', [id], [edit(2), edit(3)]
  );
  expect(statuses(results)).toEqual([200, 200]);

  const log = (await ctx.as('admin').get(`/api/audit-logs?entityId=${id}`).expect(200)).body.data.data.reverse();
  expect(log).toHaveLength(3);
  expect(log[1].before.amount).toBe(log[0].after.amount);
  expect(log[2].before.amount).toBe(log[1].after.amount);
});

it('one email creates one account', async () => {
  const signup = () => request(ctx.app).post('/api/auth/register')
    .send({ name: 'Twin', email: 'twin@test.com', password: PASSWORD });
  const results = await runTogether('LOCK TABLE users IN EXCLUSIVE MODE', [], [signup, signup]);
  expect(statuses(results)).toEqual([201, 409]);
});

it('a failed transaction returns a clean connection', async () => {
  await expect(ctx.db.transaction((tx) => tx.query('SELECT * FROM missing'))).rejects.toThrow(/missing/);
  await Promise.all(Array.from({ length: 6 }, () => ctx.db.query('SELECT 1')));
});

it('reports an unreachable database', async () => {
  const { Database } = require('../src/config/database');
  const createApp = require('../src/app');
  const offline = new Database({ connectionString: 'postgres://finance@127.0.0.1:1/finance' });
  await request(createApp(offline)).get('/health').expect(503);
  await request(ctx.app).get('/health').expect(200);
  await offline.close();
});
