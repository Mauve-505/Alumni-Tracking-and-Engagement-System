const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { optionalEnv } = require('../config/env');

function signAccessToken(user) {
  const secret = optionalEnv('JWT_SECRET');
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      token_version: user.token_version ?? 0,
      type: 'access',
    },
    secret,
    { expiresIn: '8h' }
  );
}

exports.register = async (req, res) => {
  const { email, password, first_name, last_name, college } = req.body;

  if (
    typeof email !== 'string' || !email.trim() ||
    typeof password !== 'string' || !password ||
    typeof first_name !== 'string' || !first_name.trim() ||
    typeof last_name !== 'string' || !last_name.trim()
  ) {
    return res.status(400).json({ error: 'Please fill in all fields' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await client.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (exists.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hash = await bcrypt.hash(password, 10);

    const userResult = await client.query(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id, email, role, token_version`,
      [normalizedEmail, hash]
    );
    const user = userResult.rows[0];

    const profileResult = await client.query(
      `INSERT INTO alumni_profiles (user_id, first_name, last_name, college)
       VALUES ($1, $2, $3, $4) RETURNING id, status`,
      [user.id, first_name.trim(), last_name.trim(),
       typeof college === 'string' && college.trim() ? college.trim() : null]
    );

    const token = signAccessToken(user);
    await client.query('COMMIT');

    res.status(201).json({
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile_id: profileResult.rows[0].id,
        status: profileResult.rows[0].status,
        token,
      },
    });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client?.release();
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const result = await pool.query(
      `SELECT u.*, p.id AS profile_id, p.status AS profile_status
       FROM users u
       LEFT JOIN alumni_profiles p ON p.user_id = u.id
       WHERE u.email = $1`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'This account has been disabled. Please contact the alumni office.' });
    }

    res.json({
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile_id: user.profile_id,
        status: user.profile_status,
        token: signAccessToken(user),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// Revokes every token for the account. Clients must also discard their token.
exports.logout = async (req, res) => {
  try {
    await pool.query(
      'UPDATE users SET token_version = token_version + 1 WHERE id = $1',
      [req.user.id]
    );
    res.json({ data: { logged_out: true } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
