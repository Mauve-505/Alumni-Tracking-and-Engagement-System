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

test('census review and survey answers use the verified session', { skip }, async (t) => {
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
  const email = `m4_${stamp}@test.local`;
  const password = 'Password123';

  const registered = await call('POST', '/api/auth/register', {
    body: { email, password, first_name: 'Alice', last_name: 'Tester' },
  });
  assert.equal(registered.status, 201);
  const alumni = registered.body.data;
  const alumniToken = alumni.token;

  // Census is recorded, not written straight into the profile.
  const census = await call('POST', '/api/alumni/survey-census', {
    token: alumniToken,
    body: {
      email,
      first_name: 'CensusFirst',
      college: 'College X',
      graduation_year: '2020',
      course_completed: 'BSCS',
      contact_number: '09170000000',
    },
  });
  assert.equal(census.status, 201);
  const submissionId = census.body.data.id;

  const before = await pool.query('SELECT first_name FROM alumni_profiles WHERE id = $1', [
    alumni.profile_id,
  ]);
  assert.equal(before.rows[0].first_name, 'Alice');

  // Promote only in the disposable database to review the submission.
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [alumni.id]);
  const adminLogin = await call('POST', '/api/auth/login', { body: { email, password } });
  const adminToken = adminLogin.body.data.token;

  const list = await call('GET', '/api/admin/census-submissions', { token: adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.some((submission) => submission.id === submissionId));

  const applied = await call('PATCH', `/api/admin/census-submissions/${submissionId}`, {
    token: adminToken,
    body: { action: 'apply' },
  });
  assert.equal(applied.status, 200);

  const after = await pool.query(
    'SELECT first_name, college, graduation_year FROM alumni_profiles WHERE id = $1',
    [alumni.profile_id]
  );
  assert.equal(after.rows[0].first_name, 'CensusFirst');
  assert.equal(after.rows[0].college, 'College X');
  assert.equal(after.rows[0].graduation_year, 2020);

  const repeated = await call('PATCH', `/api/admin/census-submissions/${submissionId}`, {
    token: adminToken,
    body: { action: 'reject' },
  });
  assert.equal(repeated.status, 409);

  // Survey creation, participation and results.
  const survey = await call('POST', '/api/surveys', {
    token: adminToken,
    body: {
      title: `M4 survey ${stamp}`,
      status: 'open',
      questions: [
        { question_text: 'Pick one', question_type: 'single_choice', options: ['A', 'B'], is_required: true },
        { question_text: 'Explain', question_type: 'text', is_required: true },
      ],
    },
  });
  assert.equal(survey.status, 201);
  const surveyId = survey.body.data.id;

  const detail = await call('GET', `/api/surveys/${surveyId}`, { token: adminToken });
  assert.equal(detail.status, 200);
  const [choice, text] = detail.body.data.questions;

  const answers = { [choice.id]: 'A', [text.id]: 'Because' };
  const submitted = await call('POST', `/api/surveys/${surveyId}/answers`, {
    token: adminToken,
    body: { answers },
  });
  assert.equal(submitted.status, 200);

  const results = await call('GET', `/api/surveys/${surveyId}/results`, { token: adminToken });
  assert.equal(results.status, 200);
  assert.equal(results.body.data.response_count, 1);

  const invalid = await call('POST', `/api/surveys/${surveyId}/answers`, {
    token: adminToken,
    body: { answers: { [choice.id]: 'Z', [text.id]: 'Invalid choice' } },
  });
  assert.equal(invalid.status, 400);
});
