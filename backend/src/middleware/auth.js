const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { optionalEnv } = require('../config/env');

function getToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

function unauthorized(message) {
  return Object.assign(new Error(message), { status: 401 });
}

async function loadUser(token) {
  const secret = optionalEnv('JWT_SECRET');
  if (!secret) throw new Error('JWT_SECRET is not configured');

  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Invalid or expired session');
  }
  if (payload.type !== 'access' || !/^\d+$/.test(String(payload.sub))) {
    throw unauthorized('Invalid session');
  }

  const result = await pool.query(
    `SELECT u.id, u.email, u.role, u.token_version, u.is_active,
            p.id AS profile_id, p.status AS profile_status
     FROM users u
     LEFT JOIN alumni_profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [Number(payload.sub)]
  );
  if (result.rows.length === 0) throw unauthorized('Unknown user');

  const user = result.rows[0];
  if (!user.is_active) {
    throw Object.assign(new Error('This account has been disabled'), { status: 403 });
  }
  if (user.token_version !== payload.token_version) {
    throw unauthorized('Session has been revoked');
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    profileId: user.profile_id,
    profileStatus: user.profile_status,
  };
}

function requireAuth(req, res, next) {
  const token = getToken(req);
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  loadUser(token)
    .then((user) => {
      req.user = user;
      next();
    })
    .catch((err) => {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    });
}

// For public endpoints that behave differently for a signed-in admin/user.
function optionalAuth(req, res, next) {
  if (!getToken(req)) return next();
  return requireAuth(req, res, next);
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access only' });
  }
  next();
}

function requireAlumniProfile(req, res, next) {
  if (!req.user?.profileId) {
    return res.status(403).json({ error: 'An alumni profile is required' });
  }
  next();
}

module.exports = { requireAuth, optionalAuth, requireAdmin, requireAlumniProfile };
