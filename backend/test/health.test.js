const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

// This test intentionally does not touch PostgreSQL: it starts the
// Express app and checks the health route over HTTP.
test('GET /api/health responds without a database', async (t) => {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });

  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  );

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});
