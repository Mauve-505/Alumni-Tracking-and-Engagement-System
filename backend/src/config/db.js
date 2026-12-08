const { Pool, types } = require('pg');
const { optionalEnv } = require('./env');

// Return DATE columns as plain 'YYYY-MM-DD' strings (avoids timezone shifts)
types.setTypeParser(1082, (value) => value);

// The pool is created even when DATABASE_URL is absent so the app can be
// imported by tests; server.js validates configuration before connecting.
const pool = new Pool({ connectionString: optionalEnv('DATABASE_URL') });

module.exports = pool;