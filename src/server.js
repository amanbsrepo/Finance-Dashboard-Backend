require('dotenv').config({ quiet: true });
const createApp = require('./app');
const { closeDb } = require('./config/database');

const PORT = process.env.PORT || 3000;

const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`\n🚀 Finance Dashboard API`);
  console.log(`   Running on: http://localhost:${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Health check: http://localhost:${PORT}/health\n`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    closeDb();
    console.log('Server closed.');
    process.exit(0);
  });
});

module.exports = server;
