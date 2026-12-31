const { setup, record } = require('./helpers');

let ctx;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.close());

const countRecords = async () =>
  (await ctx.db.query('SELECT COUNT(*)::int AS n FROM financial_records')).rows[0].n;
const post = (body, key) => {
  const req = ctx.as('analyst').post('/api/records');
  return (key ? req.set('Idempotency-Key', key) : req).send(record(body));
};

describe('Audit log', () => {
  it('records who created, changed and deleted a record', async () => {
    const { id } = (await post({ amount: 10 }).expect(201)).body.data;
    await ctx.as('analyst').patch(`/api/records/${id}`).send({ amount: 12.5 }).expect(200);
    await ctx.as('admin').delete(`/api/records/${id}`).expect(200);

    const res = await ctx.as('admin').get(`/api/audit-logs?entity=record&entityId=${id}`).expect(200);
    const log = res.body.data.data;
    expect(log.map((e) => [e.action, e.actor_id, e.before?.amount, e.after?.amount])).toEqual([
      ['delete', ctx.accounts.admin.id, 12.5, undefined],
      ['update', ctx.accounts.analyst.id, 10, 12.5],
      ['create', ctx.accounts.analyst.id, undefined, 10],
    ]);
  });

  it('never stores a password', async () => {
    await ctx.as('admin').patch(`/api/users/${ctx.accounts.viewer.id}`).send({ name: 'Renamed' }).expect(200);
    const res = await ctx.as('admin').get('/api/audit-logs?entity=user').expect(200);
    expect(res.body.data.pagination.total).toBe(4); // Three accounts created, one renamed.
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/);
  });

  it('undoes the change when the audit entry cannot be saved', async () => {
    const { id } = (await post({ amount: 10 }).expect(201)).body.data;
    await ctx.db.query('ALTER TABLE audit_log ADD CONSTRAINT refuse_everything CHECK (false) NOT VALID');
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    await post({ amount: 99 }).expect(500);
    await ctx.as('analyst').patch(`/api/records/${id}`).send({ amount: 99 }).expect(500);
    quiet.mockRestore();

    expect(await countRecords()).toBe(1);
    const res = await ctx.as('viewer').get(`/api/records/${id}`).expect(200);
    expect(res.body.data.amount).toBe(10);
  });

  it.each(["UPDATE audit_log SET action = 'delete'", 'DELETE FROM audit_log', 'TRUNCATE audit_log'])('blocks %s', async (sql) => {
    await post().expect(201);
    await expect(ctx.db.query(sql)).rejects.toThrow(/append-only/);
  });

  it.each(['analyst', 'viewer'])('is hidden from a %s', (role) => ctx.as(role).get('/api/audit-logs').expect(403));
});

describe('Idempotency-Key', () => {
  it('returns the first result when a request is repeated', async () => {
    const first = await post({ amount: 50 }, 'payment-0001').expect(201);
    const again = await post({ amount: 50 }, 'payment-0001').expect(201);
    expect(again.body).toEqual(first.body);
    expect(first.headers['idempotency-replayed']).toBeUndefined();
    expect(again.headers['idempotency-replayed']).toBe('true');
    expect(await countRecords()).toBe(1);
  });

  it('creates one record when the same request arrives five times together', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => post({}, 'payment-0002')));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(results.map((r) => r.body.data.id)).size).toBe(1);
    expect(await countRecords()).toBe(1);
  });

  it('rejects a key that was used for different data', async () => {
    await post({ amount: 50 }, 'payment-0003').expect(201);
    await post({ amount: 60 }, 'payment-0003').expect(422);
    expect(await countRecords()).toBe(1);
  });

  it('keeps the keys of different users apart', async () => {
    await post({}, 'payment-0004').expect(201);
    await ctx.as('admin').post('/api/records').set('Idempotency-Key', 'payment-0004').send(record()).expect(201);
    expect(await countRecords()).toBe(2);
  });

  it('does not use up the key when the request fails', async () => {
    await post({ amount: -1 }, 'payment-0005').expect(400);
    await post({ amount: 1 }, 'payment-0005').expect(201);
  });

  it('rejects a malformed key', () => post({}, 'short').expect(400));

  it('creates separate records without a key', async () => {
    await post().expect(201);
    await post().expect(201);
    expect(await countRecords()).toBe(2);
  });
});
