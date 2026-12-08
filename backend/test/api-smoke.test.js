const test = require('node:test');
const assert = require('node:assert/strict');

// This test only runs against a database whose name ends in "_test".
// It is skipped when DATABASE_URL is absent or points anywhere else,
// so a production or development database can never be exercised.
function disposableTestDatabase() {
  const value = process.env.DATABASE_URL;
  if (!value) return null;
  try {
    const databaseName = new URL(value).pathname.replace(/^\//, '');
    return databaseName.endsWith('_test') ? value : null;
  } catch {
    return null;
  }
}

const databaseUrl = disposableTestDatabase();

test(
  'core public API endpoints respond using the disposable test database',
  { skip: databaseUrl ? false : 'DATABASE_URL not set or database name does not end with _test' },
  async (t) => {
    const app = require('../src/app');
    const pool = require('../src/config/db');

    const server = await new Promise((resolve) => {
      const instance = app.listen(0, () => resolve(instance));
    });

    t.after(async () => {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await pool.end();
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    for (const route of ['/api/health', '/api/alumni', '/api/institutions', '/api/posts', '/api/events']) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 200, `${route} should return 200`);
      await response.json();
    }
  }
);
