const request = require('supertest');
const jwt = require('jsonwebtoken');
const { setup, record, PASSWORD } = require('./helpers');

let ctx;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.close());

describe('Public signup cannot grant privileges', () => {
  it.each(['admin', 'analyst', 'viewer'])('rejects a signup that asks for the %s role', async (role) => {
    const res = await request(ctx.app).post('/api/auth/register')
      .send({ name: 'Mallory', email: 'mallory@test.com', password: PASSWORD, role });
    expect(res.status).toBe(400);
    const { rowCount } = await ctx.db.query('SELECT 1 FROM users WHERE email = $1', ['mallory@test.com']);
    expect(rowCount).toBe(0);
  });

  it('makes every new account a viewer', async () => {
    const res = await request(ctx.app).post('/api/auth/register')
      .send({ name: 'Vera', email: 'vera@test.com', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('viewer');
  });
});

describe('Access follows the current account, not the old token', () => {
  it('a demoted analyst can no longer create records', async () => {
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.analyst.id}`).send({ role: 'viewer' }).expect(200);
    await ctx.as('analyst').post('/api/records').send(record()).expect(403);
  });

  it('a promoted viewer gets access without logging in again', async () => {
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.viewer.id}`).send({ role: 'analyst' }).expect(200);
    await ctx.as('viewer').post('/api/records').send(record()).expect(201);
  });

  it('a deactivated user is locked out at once', async () => {
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.viewer.id}`).send({ status: 'inactive' }).expect(200);
    await ctx.as('viewer').get('/api/records').expect(401);
  });

  it('a deleted user is locked out at once', async () => {
    await ctx.as('admin').delete(`/api/users/${ctx.accounts.viewer.id}`).expect(200);
    await ctx.as('viewer').get('/api/records').expect(401);
  });
});

describe('Tokens', () => {
  const call = (token) => request(ctx.app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

  it('rejects a token signed with the old public default secret', async () => {
    const forged = jwt.sign({ id: ctx.accounts.admin.id, role: 'admin' }, 'dev_secret_change_me_in_production');
    await call(forged).expect(401);
  });

  it('rejects an expired token', async () => {
    const expired = jwt.sign({ id: ctx.accounts.admin.id }, process.env.JWT_SECRET, { expiresIn: -1 });
    await call(expired).expect(401);
  });

  it.each([undefined, '', 'short'])('refuses to run with JWT_SECRET=%p', (secret) => {
    const saved = process.env.JWT_SECRET;
    if (secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = secret;
    try {
      jest.isolateModules(() => {
        expect(() => require('../src/utils/jwt').signToken({ id: 'x' })).toThrow(/JWT_SECRET/);
      });
    } finally {
      process.env.JWT_SECRET = saved;
    }
  });
});
