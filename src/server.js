require('dotenv').config({ quiet: true });
const createApp = require('./app');
const { openDatabase } = require('./config/database');
const { migrate } = require('./config/migrate');

async function main() {
  const db = openDatabase();
  const app = createApp(db);
  await migrate(db);

  const port = process.env.PORT || 3000;
  const server = app.listen(port, () => {
    console.log(`Finance Records API: http://localhost:${port} (documentation at /docs)`);
  });

  const stop = (signal) => {
    console.log(`${signal} received. Finishing open requests...`);
    server.close(async () => {
      await db.close();
      console.log('Server closed.');
    });
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

main().catch((err) => {
  console.error('Could not start:', err.message || err);
  process.exit(1);
});
