process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-that-is-longer-than-32-characters';
process.env.TEST_DATABASE_URL ||= 'postgres://finance:finance@localhost:5433/finance';
process.env.RATE_LIMIT_MAX = '10000';
