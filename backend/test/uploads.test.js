const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isolate uploads from the project directory before the app is loaded.
const uploadDir = path.join(os.tmpdir(), `alumni-upload-test-${process.pid}-${Date.now()}`);
process.env.UPLOAD_DIR = uploadDir;
process.env.UPLOAD_QUOTA_BYTES = String(1024 * 1024);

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

test('uploads enforce ownership, quota, and metadata', { skip }, async (t) => {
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
    fs.rmSync(uploadDir, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, route, { token, body, raw } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };

  const stamp = Date.now();
  const password = 'Password123';
  const emailA = `upload_a_${stamp}@test.local`;
  const emailB = `upload_b_${stamp}@test.local`;

  const registeredA = await call('POST', '/api/auth/register', {
    body: { email: emailA, password, first_name: 'Upload', last_name: 'A' },
  });
  const registeredB = await call('POST', '/api/auth/register', {
    body: { email: emailB, password, first_name: 'Upload', last_name: 'B' },
  });
  const alumniA = registeredA.body.data;
  const alumniB = registeredB.body.data;

  // Minimal buffer with a real PNG signature; the validator checks magic bytes.
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('m5-upload-test'),
  ]);

  const photo = await call('POST', `/api/alumni/${alumniA.profile_id}/photo`, {
    token: alumniA.token,
    raw: png,
  });
  assert.equal(photo.status, 200);

  const certificate = await call('POST', `/api/alumni/${alumniA.profile_id}/certificate`, {
    token: alumniA.token,
    raw: png,
  });
  assert.equal(certificate.status, 201);

  const metadata = await pool.query(
    'SELECT kind, path, size_bytes FROM uploaded_files WHERE owner_user_id = $1 ORDER BY id',
    [alumniA.id]
  );
  assert.equal(metadata.rows.length, 2);
  assert.deepEqual(metadata.rows.map((row) => row.kind), ['photos', 'certificates']);
  assert.ok(metadata.rows.every((row) => row.size_bytes === png.length));

  const crossUser = await call('POST', `/api/alumni/${alumniB.profile_id}/photo`, {
    token: alumniA.token,
    raw: png,
  });
  assert.equal(crossUser.status, 403);

  // Quota is read per request, so it can be lowered for this check.
  process.env.UPLOAD_QUOTA_BYTES = '10';
  const overQuota = await call('POST', `/api/alumni/${alumniA.profile_id}/photo`, {
    token: alumniA.token,
    raw: png,
  });
  assert.equal(overQuota.status, 413);
  process.env.UPLOAD_QUOTA_BYTES = String(1024 * 1024);

  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [alumniA.id]);
  const adminLogin = await call('POST', '/api/auth/login', {
    body: { email: emailA, password },
  });
  const adminImage = await call('POST', '/api/uploads/image', {
    token: adminLogin.body.data.token,
    raw: png,
  });
  assert.equal(adminImage.status, 201);
  assert.match(adminImage.body.data.url, /^\/uploads\/images\//);
});
