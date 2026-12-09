const pool = require('../config/db');

// Ownership check for profile-scoped resources. The caller's identity comes
// from the verified session (req.user), never from the request body/query.
async function checkProfileAccess(profileId, user) {
  if (!user) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }
  const profile = await pool.query('SELECT user_id FROM alumni_profiles WHERE id = $1', [profileId]);
  if (profile.rows.length === 0) {
    return { ok: false, status: 404, error: 'Alumni profile not found' };
  }
  if (profile.rows[0].user_id === user.id || user.role === 'admin') {
    return { ok: true };
  }
  return { ok: false, status: 403, error: 'You can only edit your own profile' };
}

module.exports = { checkProfileAccess };
