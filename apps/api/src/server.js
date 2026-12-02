const env = require('./config/env');
const { createDb } = require('./db/pool');
const { createApp } = require('./app');

const db = createDb();
const app = createApp({ db });

const server = app.listen(env.port, () => {
  console.log(`My Circle API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

function shutdown(signal) {
  console.log(`Received ${signal}. Closing server gracefully...`);
  server.close(async () => {
    try {
      await db.close();
      process.exit(0);
    } catch (err) {
      console.error('Error closing database pool:', err.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
