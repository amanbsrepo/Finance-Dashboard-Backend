const { setup, record, PASSWORD } = require('./helpers');

let ctx;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.close());

describe('User management is for admins', () => {
  const calls = [
    ['get', '/api/users'], ['post', '/api/users'], ['get', '/api/users/0b0e7c9a-0000-4000-8000-000000000000'],
    ['patch', '/api/users/0b0e7c9a-0000-4000-8000-000000000000'], ['delete', '/api/users/0b0e7c9a-0000-4000-8000-000000000000'],
  ];
  for (const role of ['analyst', 'viewer']) {
    it.each(calls)(`${role} cannot %s %s`, (method, url) => ctx.as(role)[method](url).expect(403));
  }

  it('lists users without passwords and filters by status', async () => {
    const all = await ctx.as('admin').get('/api/users').expect(200);
    expect(all.body.data).toHaveLength(3);
    expect(JSON.stringify(all.body)).not.toMatch(/password|\$2[aby]\$/);
    const inactive = await ctx.as('admin').get('/api/users?status=inactive').expect(200);
    expect(inactive.body.data).toHaveLength(0);
    await ctx.as('admin').get('/api/users?status=unknown').expect(400);
  });

  it('lets an admin create an account with a role', async () => {
    const res = await ctx.as('admin').post('/api/users')
      .send({ name: 'New Analyst', email: 'new@test.com', password: PASSWORD, role: 'analyst' }).expect(201);
    expect(res.body.data.role).toBe('analyst');
    expect(res.body.data.password).toBeUndefined();
  });

  it.each(['missing', '0b0e7c9a-0000-4000-8000-000000000000'])('returns 404 for the unknown user %s', (id) =>
    ctx.as('admin').get(`/api/users/${id}`).expect(404));

  it('rejects an email that is already in use', () => ctx.as('admin').post('/api/users')
    .send({ name: 'Copy', email: 'viewer@test.com', password: PASSWORD, role: 'viewer' }).expect(409));
});

describe('Accounts that must be kept', () => {
  it('explains why a user with records cannot be deleted', async () => {
    await ctx.as('analyst').post('/api/records').send(record()).expect(201);
    const res = await ctx.as('admin').delete(`/api/users/${ctx.accounts.analyst.id}`).expect(409);
    expect(res.body.message).toMatch(/deactivate/i);
  });

  it.each([{ role: 'viewer' }, { status: 'inactive' }])('the last admin cannot apply %p', (change) =>
    ctx.as('admin').patch(`/api/users/${ctx.accounts.admin.id}`).send(change).expect(409));

  it('one of two admins can step down', async () => {
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.analyst.id}`).send({ role: 'admin' }).expect(200);
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.admin.id}`).send({ role: 'viewer' }).expect(200);
  });
});
