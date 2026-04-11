require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const createAuthRouter      = require('./routes/auth.routes');
const createUserRouter      = require('./routes/user.routes');
const createRecordRouter    = require('./routes/record.routes');
const createDashboardRouter = require('./routes/dashboard.routes');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');

function createApp(db = null) {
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
  app.get('/health', (req, res) => {
    res.json({
      success: true,
      message: 'Finance Dashboard API is running',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    });
  });

  // ── API routes ────────────────────────────────────────────────────────────
  app.use('/api/auth',      createAuthRouter(db));
  app.use('/api/users',     createUserRouter(db));
  app.use('/api/records',   createRecordRouter(db));
  app.use('/api/dashboard', createDashboardRouter(db));

  // ── API info route ────────────────────────────────────────────────────────
  app.get('/api', (req, res) => {
    res.json({
      success: true,
      message: 'Finance Dashboard API',
      version: '1.0.0',
      endpoints: {
        auth:      '/api/auth',
        users:     '/api/users',
        records:   '/api/records',
        dashboard: '/api/dashboard',
      },
    });
  });

  // ── Error handlers ────────────────────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
