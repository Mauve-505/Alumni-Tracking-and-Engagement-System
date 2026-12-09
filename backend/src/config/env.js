const path = require('path');
require('dotenv').config({
  path: path.join(__dirname, '..', '..', '.env'),
  quiet: true,
});

function optionalEnv(name, fallback = undefined) {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

function requireEnv(name) {
  const value = optionalEnv(name);
  if (!value) {
    throw new Error(
      `${name} is required. Copy backend/.env.example to backend/.env and set it.`
    );
  }
  return value;
}

function parsePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  return port;
}

// Called by server.js only. Importing the app (for tests) must not
// require a live database configuration.
function validateServerEnv() {
  return {
    nodeEnv: optionalEnv('NODE_ENV', 'development'),
    port: parsePort(optionalEnv('PORT', '5000')),
    databaseUrl: requireEnv('DATABASE_URL'),
    jwtSecret: requireEnv('JWT_SECRET'),
    corsOrigin: optionalEnv('CORS_ORIGIN', ''),
  };
}

module.exports = { optionalEnv, requireEnv, validateServerEnv };
