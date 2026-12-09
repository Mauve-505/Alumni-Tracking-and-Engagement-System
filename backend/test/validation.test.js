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

test('protected event creation requires authentication', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'No credentials' }),
  });

  assert.equal(response.status, 401);
  assert.match((await response.json()).error, /authentication/i);
});

test('login rejects malformed fields before touching the database', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email' }),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /email/i);
});
