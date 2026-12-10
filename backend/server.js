const { validateServerEnv } = require('./src/config/env');

let config;
try {
  config = validateServerEnv();
} catch (err) {
  console.error(`Configuration error: ${err.message}`);
  process.exit(1);
}

const app = require('./src/app');
const pool = require('./src/config/db');

const PORT = config.port;

pool.query('SELECT NOW()')
  .then(() => {
    console.log('Database connected');
    const server = app.listen(PORT, '0.0.0.0', () => console.log(`Server running on port ${PORT}`));

    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down`);
      server.close(() => {
        pool.end().finally(() => process.exit(0));
      });
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  })
  .catch(async (err) => {
    console.error('Database connection failed:', err.message);
    process.exitCode = 1;
    await pool.end().catch(() => {});
  });