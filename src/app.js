const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const createAuthRouter      = require('./routes/auth.routes');
const createUserRouter      = require('./routes/user.routes');
const createRecordRouter    = require('./routes/record.routes');
const createDashboardRouter = require('./routes/dashboard.routes');
const createAuditRouter     = require('./routes/audit.routes');
const openapi = require('./docs/openapi');
const { getSecret } = require('./utils/jwt');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');

function createApp(db) {
  getSecret(); // Stop at startup when JWT_SECRET is missing, not at the first login.
  const app = express();

  // ── Security & utility middleware ─────────────────────────────────────────
  app.use(helmet());
  app.use(cors());
  app.use(compression());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // ── Rate limiting ─────────────────────────────────────────────────────────
  const limiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max:      Number(process.env.RATE_LIMIT_MAX) || 100,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: 'Too many requests, please try again later.' },
  });
  app.use('/api/', limiter);

  // ── Health check ──────────────────────────────────────────────────────────
  app.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ success: true, message: 'The API and its database are working.' });
    } catch {
      res.status(503).json({ success: false, message: 'The database cannot be reached.' });
    }
  });

  // ── API routes ────────────────────────────────────────────────────────────
  app.use('/api/auth',      createAuthRouter(db));
  app.use('/api/users',     createUserRouter(db));
  app.use('/api/records',   createRecordRouter(db));
  app.use('/api/dashboard', createDashboardRouter(db));
  app.use('/api/audit-logs', createAuditRouter(db));

  // ── API info route ────────────────────────────────────────────────────────
  app.get('/api', (req, res) => {
    res.json({
      success: true,
      message: 'Finance Dashboard API',
      version: openapi.info.version,
      endpoints: {
        auth:      '/api/auth',
        users:     '/api/users',
        records:   '/api/records',
        dashboard: '/api/dashboard',
        auditLogs: '/api/audit-logs',
      },
    });
  });

  // ── Interactive documentation ──────────────────────────────────────────────
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // ── Error handlers ────────────────────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
