const test = require('node:test');
const assert = require('node:assert/strict');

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

test('account disable/enable and RSVP cancellation work', { skip }, async (t) => {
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
  const emailA = `access_a_${stamp}@test.local`;
  const emailB = `access_b_${stamp}@test.local`;

  const regA = await call('POST', '/api/auth/register', {
    body: { email: emailA, password, first_name: 'Access', last_name: 'Alumni' },
  });
  const regB = await call('POST', '/api/auth/register', {
    body: { email: emailB, password, first_name: 'Access', last_name: 'Admin' },
  });
  const alumniA = regA.body.data;
  const alumniB = regB.body.data;

  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [alumniB.id]);
  const adminLogin = await call('POST', '/api/auth/login', {
    body: { email: emailB, password },
  });
  const adminToken = adminLogin.body.data.token;

  const event = await call('POST', '/api/events', {
    token: adminToken,
    body: { title: `RSVP test ${stamp}`, event_date: '2026-12-30' },
  });
  assert.equal(event.status, 201);
  const eventId = event.body.data.id;

  // Attend, then cancel: the attendee count must go back down.
  assert.equal(
    (await call('POST', `/api/events/${eventId}/rsvp`, {
      token: alumniA.token,
      body: { response: 'going' },
    })).status,
    200
  );
  let events = await call('GET', '/api/events', { token: alumniA.token });
  let mine = events.body.data.find((item) => item.id === eventId);
  assert.equal(mine.rsvp_count, 1);
  assert.equal(mine.my_response, 'going');

  const cancelled = await call('POST', `/api/events/${eventId}/rsvp`, {
    token: alumniA.token,
    body: { response: 'declined' },
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.rsvp, null);
  assert.equal(cancelled.body.data.counts.total, 0);

  events = await call('GET', '/api/events', { token: alumniA.token });
  mine = events.body.data.find((item) => item.id === eventId);
  assert.equal(mine.rsvp_count, 0);
  assert.equal(mine.my_response, null);

  // Disable the account: existing token and new login must both be refused.
  const disabled = await call('PATCH', `/api/admin/records/${alumniA.profile_id}/access`, {
    token: adminToken,
    body: { active: false },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.body.data.is_active, false);

  assert.equal((await call('GET', `/api/alumni/${alumniA.profile_id}`, { token: alumniA.token })).status, 403);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: emailA, password } })).status, 403);

  const enabled = await call('PATCH', `/api/admin/records/${alumniA.profile_id}/access`, {
    token: adminToken,
    body: { active: true },
  });
  assert.equal(enabled.status, 200);
  const relogin = await call('POST', '/api/auth/login', { body: { email: emailA, password } });
  assert.equal(relogin.status, 200);
  const alumniToken = relogin.body.data.token;

  // Alumni can add their own achievements, but cannot feature them or add to another profile.
  const ownAchievement = await call('POST', '/api/achievements', {
    token: alumniToken,
    body: { profile_id: alumniA.profile_id, title: 'Self service achievement', is_featured: true },
  });
  assert.equal(ownAchievement.status, 201);
  assert.equal(ownAchievement.body.data.is_featured, false);

  assert.equal(
    (await call('POST', '/api/achievements', {
      token: alumniToken,
      body: { profile_id: alumniB.profile_id, title: 'Other profile' },
    })).status,
    403
  );

  const adminAchievement = await call('POST', '/api/achievements', {
    token: adminToken,
    body: { profile_id: alumniA.profile_id, title: 'Admin featured', is_featured: true },
  });
  assert.equal(adminAchievement.status, 201);
  assert.equal(adminAchievement.body.data.is_featured, true);

  const audit = await call('GET', '/api/admin/audit-log?limit=200', { token: adminToken });
  assert.equal(audit.status, 200);
  const actions = audit.body.data.map((entry) => entry.action);
  assert.ok(actions.includes('account_disabled'));
  assert.ok(actions.includes('account_enabled'));
});
