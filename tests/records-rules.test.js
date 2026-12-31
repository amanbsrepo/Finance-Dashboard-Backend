const { setup, record } = require('./helpers');

let ctx;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.close());
const create = (body) => ctx.as('analyst').post('/api/records').send(record(body));

describe('Money is exact', () => {
  it('adds 0.1 and 0.2 to exactly 0.3', async () => {
    await create({ amount: 0.1 }).expect(201);
    await create({ amount: 0.2 }).expect(201);
    const res = await ctx.as('analyst').get('/api/dashboard/summary').expect(200);
    expect(res.body.data).toMatchObject({ total_income: 0.3, total_expenses: 0, net_balance: 0.3 });
  });

  it.each([[0.01, 201], [1.1, 201], [19.99, 201], [9999999999.99, 201],
    [0, 400], [-1, 400], [0.001, 400], [10.005, 400], [10000000000, 400], ['100', 400]])(
    'amount %p returns %p', async (amount, status) => {
      const res = await create({ amount }).expect(status);
      if (status === 201) expect(res.body.data.amount).toBe(amount);
    });
});

describe('Dates', () => {
  it.each([['2024-02-29', 201], ['2023-02-29', 400], ['2024-13-01', 400], ['2024-04-31', 400], ['2024-1-1', 400]])(
    'date %p returns %p', (date, status) => create({ date }).expect(status));

  it('rejects a range that ends before it starts', () =>
    ctx.as('viewer').get('/api/records?dateFrom=2024-02-01&dateTo=2024-01-01').expect(400));
});

describe('Text', () => {
  it('stores SQL as plain text', async () => {
    const category = `x'); DROP TABLE users; --`;
    await create({ category }).expect(201);
    const res = await ctx.as('viewer').get(`/api/records?category=${encodeURIComponent(category)}`).expect(200);
    expect(res.body.data.data.map((r) => r.category)).toEqual([category]);
  });

  it('rejects a character PostgreSQL cannot store', () => create({ description: 'a\u0000b' }).expect(400));
});

describe('Filters and pages', () => {
  beforeEach(async () => {
    await create({ amount: 10, date: '2023-12-31' });
    await create({ amount: 20, date: '2024-01-01' });
    await create({ amount: 30, date: '2024-01-31', type: 'expense', category: 'IT' });
    await create({ amount: 40, date: '2024-02-01' });
  });

  it('includes both ends of a date range', async () => {
    const res = await ctx.as('viewer').get('/api/records?dateFrom=2024-01-01&dateTo=2024-01-31').expect(200);
    expect(res.body.data.data.map((r) => r.amount)).toEqual([30, 20]);
  });

  it('splits results into pages', async () => {
    const res = await ctx.as('viewer').get('/api/records?page=2&limit=3').expect(200);
    expect(res.body.data.data.map((r) => r.amount)).toEqual([10]);
    expect(res.body.data.pagination).toEqual({ total: 4, page: 2, limit: 3, totalPages: 2 });
  });

  it.each(['page=0', 'limit=0', 'limit=101', 'type=gift'])('rejects ?%s', (query) =>
    ctx.as('viewer').get(`/api/records?${query}`).expect(400));

  it('applies the date range to monthly trends', async () => {
    const res = await ctx.as('analyst').get('/api/dashboard/trends?dateFrom=2024-01-01&dateTo=2024-01-31').expect(200);
    expect(res.body.data).toEqual([{ month: '2024-01', income: 20, expenses: 30, net: -10, count: 2 }]);
  });

  it('returns dates unchanged, whatever the time zone', async () => {
    const res = await ctx.as('viewer').get('/api/records?limit=1').expect(200);
    expect(res.body.data.data[0].date).toBe('2024-02-01');
  });

  it('limits totals to one year', async () => {
    const res = await ctx.as('analyst').get('/api/dashboard/summary?year=2024').expect(200);
    expect(res.body.data).toEqual({ total_income: 60, total_expenses: 30, net_balance: 30, total_records: 3 });
  });

  it('limits recent activity', async () => {
    const res = await ctx.as('analyst').get('/api/dashboard/activity?limit=2').expect(200);
    expect(res.body.data).toHaveLength(2);
  });

  it.each(['-1', '0', '51', 'abc'])('rejects an activity limit of %s', (limit) =>
    ctx.as('analyst').get(`/api/dashboard/activity?limit=${limit}`).expect(400));
});
