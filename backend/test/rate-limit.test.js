process.env.RATE_LIMIT_AUTH_MAX = '2';

const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

test('auth limiter returns 429 after the configured maximum', async (t) => {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  );
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Invalid payloads fail validation, so no database access occurs,
  // but each request still counts toward the limiter.
  const send = () =>
    fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

  assert.equal((await send()).status, 400);
  assert.equal((await send()).status, 400);
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).error, /too many/i);
});
