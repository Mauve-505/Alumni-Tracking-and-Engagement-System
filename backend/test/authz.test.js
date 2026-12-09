const test = require('node:test');
const assert = require('node:assert/strict');

// Runs only against a disposable database whose name ends in "_test"
// and only when a test signing secret is supplied.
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
const hasSecret = Boolean(process.env.JWT_SECRET);
const skip = !databaseUrl
  ? 'DATABASE_URL not set or database name does not end with _test'
  : !hasSecret
    ? 'JWT_SECRET not set'
    : false;

test('session authorization rejects forged identities and cross-user access', { skip }, async (t) => {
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
  const call = async (method, path, { token, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };

  const stamp = Date.now();
  const password = 'Password123';
  const emailA = `m2a_${stamp}@test.local`;
  const emailB = `m2b_${stamp}@test.local`;

  const registeredA = await call('POST', '/api/auth/register', {
    body: { email: emailA, password, first_name: 'Alice', last_name: 'Alumni' },
  });
  const registeredB = await call('POST', '/api/auth/register', {
    body: { email: emailB, password, first_name: 'Bob', last_name: 'Alumni' },
  });
  assert.equal(registeredA.status, 201);
  assert.equal(registeredB.status, 201);
  const alumniA = registeredA.body.data;
  const alumniB = registeredB.body.data;
  assert.ok(alumniA.token, 'registration returns a signed session token');

  const loggedInA = await call('POST', '/api/auth/login', {
    body: { email: emailA, password },
  });
  assert.equal(loggedInA.status, 200);
  const tokenA = loggedInA.body.data.token;

  // No token cannot reach admin routes.
  assert.equal((await call('GET', '/api/admin/dashboard')).status, 401);

  // A real alumni token is not an admin.
  assert.equal(
    (await call('GET', '/api/admin/dashboard', { token: tokenA })).status,
    403
  );

  // A forged requester_id does not grant admin rights.
  const forgedStatus = await call('PATCH', `/api/alumni/${alumniB.profile_id}/status`, {
    token: tokenA,
    body: { requester_id: 1, status: 'verified' },
  });
  assert.equal(forgedStatus.status, 403);

  // Alumni A cannot edit alumni B's profile.
  assert.equal(
    (await call('PUT', `/api/alumni/${alumniB.profile_id}`, {
      token: tokenA,
      body: { first_name: 'Hacked' },
    })).status,
    403
  );

  // Alumni A can edit their own profile.
  assert.equal(
    (await call('PUT', `/api/alumni/${alumniA.profile_id}`, {
      token: tokenA,
      body: { first_name: 'Alice', bio: 'Owner edit' },
    })).status,
    200
  );

  // A cannot read B's certificate (authorization happens before file lookup).
  assert.equal(
    (await call('GET', `/api/alumni/${alumniB.profile_id}/certificate`, { token: tokenA })).status,
    403
  );

  // Promote B to admin only in the disposable database.
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [alumniB.id]);
  const loggedInB = await call('POST', '/api/auth/login', {
    body: { email: emailB, password },
  });
  const adminToken = loggedInB.body.data.token;
  assert.equal((await call('GET', '/api/admin/dashboard', { token: adminToken })).status, 200);

  // Admin verifies A, then the public view must not expose private fields.
  assert.equal(
    (await call('PATCH', `/api/alumni/${alumniA.profile_id}/status`, {
      token: adminToken,
      body: { status: 'verified' },
    })).status,
    200
  );

  const publicView = await call('GET', `/api/alumni/${alumniA.profile_id}`);
  assert.equal(publicView.status, 200);
  assert.equal(publicView.body.data.user_id, undefined);
  assert.equal(publicView.body.data.email, undefined);
  assert.equal(publicView.body.data.phone, undefined);

  const ownerView = await call('GET', `/api/alumni/${alumniA.profile_id}`, { token: tokenA });
  assert.equal(ownerView.body.data.email, emailA);

  const directory = await call('GET', '/api/alumni');
  assert.ok(directory.body.data.every((row) => row.user_id === undefined));

  // RSVP identity comes from the token, not the body.
  const event = await call('POST', '/api/events', {
    token: adminToken,
    body: { title: 'Authorization test event', event_date: '2026-12-30T09:00:00' },
  });
  assert.equal(event.status, 201);
  const rsvp = await call('POST', `/api/events/${event.body.data.id}/rsvp`, {
    token: tokenA,
    body: { requester_id: alumniB.id, response: 'going' },
  });
  assert.equal(rsvp.status, 200);
  assert.equal(rsvp.body.data.rsvp.profile_id, alumniA.profile_id);

  // Census identity also comes from the token, not the submitted email.
  const census = await call('POST', '/api/alumni/survey-census', {
    token: tokenA,
    body: { email: emailB, first_name: 'CensusA' },
  });
  assert.equal(census.status, 201);
  const profileB = await pool.query('SELECT first_name FROM alumni_profiles WHERE id = $1', [
    alumniB.profile_id,
  ]);
  assert.equal(profileB.rows[0].first_name, 'Bob');

  // Logout revokes the token server-side.
  assert.equal((await call('POST', '/api/auth/logout', { token: adminToken })).status, 200);
  assert.equal((await call('GET', '/api/admin/dashboard', { token: adminToken })).status, 401);
});
