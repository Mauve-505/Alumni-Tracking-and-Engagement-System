const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

async function startServer(t) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  );
  return `http://127.0.0.1:${server.address().port}`;
}

test('registration rejects malformed fields before touching the database', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'not-an-email',
      password: 'short',
      first_name: '',
      last_name: 'Doe',
    }),
  });

  assert.equal(response.status, 400);
  const result = await response.json();
  assert.match(result.error, /email/i);
  assert.ok(Array.isArray(result.fields));
  assert.ok(result.fields.length >= 3);
});

test('event creation rejects a missing title and date', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requester_id: 1 }),
  });

  assert.equal(response.status, 400);
  const result = await response.json();
  assert.match(result.error, /title/i);
});
