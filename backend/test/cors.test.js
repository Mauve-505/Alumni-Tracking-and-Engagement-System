process.env.CORS_ORIGIN = 'http://allowed.test';

const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

test('CORS allows the configured origin and rejects others', async (t) => {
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

  const allowed = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://allowed.test' },
  });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://allowed.test');

  const blocked = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://evil.test' },
  });
  assert.equal(blocked.status, 403);
  assert.deepEqual(await blocked.json(), { error: 'Origin not allowed' });

  const noOrigin = await fetch(`${baseUrl}/api/health`);
  assert.equal(noOrigin.status, 200);
});
