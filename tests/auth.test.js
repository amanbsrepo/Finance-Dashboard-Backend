const request = require('supertest');
const createApp = require('../src/app');
const { openTestDb } = require('./helpers');

let app, close;

beforeAll(async () => {
  const test = await openTestDb();
  close = test.close;
  app = createApp(test.db);
});

afterAll(() => close());

describe('Auth Routes', () => {
  const testUser = {
    name: 'Test User',
    email: 'testuser@test.com',
    password: 'Admin@123',
  };

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const res = await request(app).post('/api/auth/register').send(testUser);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('should reject duplicate email', async () => {
      const res = await request(app).post('/api/auth/register').send(testUser);
      expect(res.status).toBe(409);
    });

    it('should reject weak password', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Test', email: 'new@test.com', password: 'weak',
      });
      expect(res.status).toBe(400);
      expect(res.body.errors).toBeDefined();
    });

    it('should reject invalid email', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Test', email: 'not-an-email', password: 'Admin@123',
      });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: testUser.email,
        password: testUser.password,
      });
      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeDefined();
    });

    it('should reject wrong password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: testUser.email,
        password: 'WrongPass@123',
      });
      expect(res.status).toBe(401);
    });

    it('should reject unknown email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'ghost@test.com',
        password: 'Admin@123',
      });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user profile', async () => {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: testUser.email, password: testUser.password,
      });
      const t = loginRes.body.data.token;
      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${t}`);
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe(testUser.email);
    });

    it('should reject unauthenticated request', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });
});
