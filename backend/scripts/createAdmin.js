// Creates or promotes the first administrator. Never ships a default account.
// Usage: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars), then `npm run admin:create`.
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
const { requireEnv, optionalEnv } = require('../src/config/env');

async function createAdmin() {
  const email = requireEnv('ADMIN_EMAIL').trim().toLowerCase();
  const password = optionalEnv('ADMIN_PASSWORD');
  const firstName = optionalEnv('ADMIN_FIRST_NAME', 'System');
  const lastName = optionalEnv('ADMIN_LAST_NAME', 'Administrator');

  if (password && password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  }

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    const id = existing.rows[0].id;
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [id]);
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, id]);
      console.log(`Existing account ${email} promoted to admin and password updated.`);
    } else {
      console.log(`Existing account ${email} promoted to admin. Password unchanged.`);
    }
    return;
  }

  if (!password) {
    throw new Error('ADMIN_PASSWORD is required when creating a new admin account');
  }

  const hash = await bcrypt.hash(password, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const user = await client.query(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin') RETURNING id",
      [email, hash]
    );
    await client.query(
      'INSERT INTO alumni_profiles (user_id, first_name, last_name) VALUES ($1, $2, $3)',
      [user.rows[0].id, firstName, lastName]
    );
    await client.query('COMMIT');
    console.log(`Admin account ${email} created.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

createAdmin()
  .catch((err) => {
    console.error('Admin bootstrap failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
