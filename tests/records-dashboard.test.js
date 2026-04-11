const request = require('supertest');
const createApp = require('../src/app');
const { getTestDb } = require('../src/config/database');

let app, db;
let adminToken, analystToken, viewerToken;
let recordId;

beforeAll(async () => {
  db = getTestDb();
  app = createApp(db);

  // Register test users
  await request(app).post('/api/auth/register').send({
    name: 'Admin', email: 'admin@test.com', password: 'Admin@123', role: 'admin',
  });
  await request(app).post('/api/auth/register').send({
    name: 'Analyst', email: 'analyst@test.com', password: 'Analyst@123', role: 'analyst',
  });
  await request(app).post('/api/auth/register').send({
    name: 'Viewer', email: 'viewer@test.com', password: 'Viewer@123', role: 'viewer',
  });

  const adminRes   = await request(app).post('/api/auth/login').send({ email: 'admin@test.com',   password: 'Admin@123' });
  const analystRes = await request(app).post('/api/auth/login').send({ email: 'analyst@test.com', password: 'Analyst@123' });
  const viewerRes  = await request(app).post('/api/auth/login').send({ email: 'viewer@test.com',  password: 'Viewer@123' });

  adminToken   = adminRes.body.data.token;
  analystToken = analystRes.body.data.token;
  viewerToken  = viewerRes.body.data.token;
});

afterAll(() => {
  if (db) db.close();
});

// ── Records ───────────────────────────────────────────────────────────────────

describe('Financial Records', () => {
  const sampleRecord = {
    amount: 5000,
    type: 'income',
    category: 'Sales',
    date: '2024-03-15',
    description: 'Test sale',
  };

  describe('POST /api/records', () => {
    it('analyst can create a record', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${analystToken}`)
        .send(sampleRecord);
      expect(res.status).toBe(201);
      expect(res.body.data.amount).toBe(5000);
      recordId = res.body.data.id;
    });

    it('admin can create a record', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleRecord, amount: 9999, type: 'expense', category: 'IT' });
      expect(res.status).toBe(201);
    });

    it('viewer CANNOT create a record', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send(sampleRecord);
      expect(res.status).toBe(403);
    });

    it('should reject invalid amount', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleRecord, amount: -100 });
      expect(res.status).toBe(400);
    });

    it('should reject invalid date format', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleRecord, date: '15-03-2024' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/records', () => {
    it('viewer can list records', async () => {
      const res = await request(app)
        .get('/api/records')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.data).toBeInstanceOf(Array);
      expect(res.body.data.pagination).toBeDefined();
    });

    it('can filter by type', async () => {
      const res = await request(app)
        .get('/api/records?type=income')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.data.every(r => r.type === 'income')).toBe(true);
    });

    it('requires authentication', async () => {
      const res = await request(app).get('/api/records');
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/records/:id', () => {
    it('analyst can update a record', async () => {
      const res = await request(app)
        .patch(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ amount: 7500, description: 'Updated' });
      expect(res.status).toBe(200);
      expect(res.body.data.amount).toBe(7500);
    });

    it('viewer CANNOT update a record', async () => {
      const res = await request(app)
        .patch(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ amount: 1 });
      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/records/:id', () => {
    it('viewer CANNOT delete a record', async () => {
      const res = await request(app)
        .delete(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(res.status).toBe(403);
    });

    it('analyst CANNOT delete a record', async () => {
      const res = await request(app)
        .delete(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${analystToken}`);
      expect(res.status).toBe(403);
    });

    it('admin CAN delete a record', async () => {
      const res = await request(app)
        .delete(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    });

    it('deleted record is no longer accessible', async () => {
      const res = await request(app)
        .get(`/api/records/${recordId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });
});

// ── Dashboard ─────────────────────────────────────────────────────────────────

describe('Dashboard', () => {
  it('analyst can access full dashboard', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.summary).toBeDefined();
    expect(res.body.data.categoryBreakdown).toBeDefined();
    expect(res.body.data.monthlyTrends).toBeDefined();
  });

  it('viewer CANNOT access dashboard', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  it('summary contains correct fields', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const s = res.body.data;
    expect(s).toHaveProperty('total_income');
    expect(s).toHaveProperty('total_expenses');
    expect(s).toHaveProperty('net_balance');
  });

  it('can filter summary by date range', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary?dateFrom=2024-01-01&dateTo=2024-12-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  it('monthly trends returns array', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
  });
});
