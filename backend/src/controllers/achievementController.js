const pool = require('../config/db');
const { checkProfileAccess } = require('../utils/access');

function validId(value) {
  return (typeof value === 'number' && Number.isInteger(value)) ||
    (typeof value === 'string' && /^\d+$/.test(value));
}

exports.listAchievements = async (req, res) => {
  try {
    const conditions = [];
    const values = [];
    if (req.query.featured === 'true') conditions.push('a.is_featured = TRUE');
    if (req.query.profile_id) {
      if (!validId(req.query.profile_id)) return res.status(400).json({ error: 'Invalid profile_id' });
      values.push(req.query.profile_id);
      conditions.push(`a.profile_id = $${values.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT a.id, a.profile_id, a.title, a.description, a.achievement_date,
              a.image_url, a.is_featured, a.created_at,
              p.first_name, p.last_name, p.college, p.graduation_year, p.photo_url
       FROM achievements a
       JOIN alumni_profiles p ON p.id = a.profile_id
       ${where}
       ORDER BY a.is_featured DESC, a.achievement_date DESC NULLS LAST, a.created_at DESC`,
       values
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.createAchievement = async (req, res) => {
  const { profile_id, title, description, achievement_date, image_url, is_featured = false } = req.body;
  if (!validId(profile_id) || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'profile_id and title are required' });
  }
  if (typeof is_featured !== 'boolean') {
    return res.status(400).json({ error: 'is_featured must be a boolean' });
  }
  try {
    const access = await checkProfileAccess(profile_id, req.user);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    // Only administrators may mark an achievement as featured.
    const featured = req.user.role === 'admin' ? is_featured : false;
    const result = await pool.query(
      `INSERT INTO achievements (profile_id, title, description, achievement_date, image_url, is_featured)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [profile_id, title.trim(), description?.trim() || null,
        achievement_date || null, image_url || null, featured]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.featureAchievement = async (req, res) => {
  const { id } = req.params;
  const { is_featured } = req.body;
  if (!validId(id) || typeof is_featured !== 'boolean') {
    return res.status(400).json({ error: 'A valid achievement id and is_featured boolean are required' });
  }
  try {
    const result = await pool.query(
      'UPDATE achievements SET is_featured = $1 WHERE id = $2 RETURNING *',
      [is_featured, id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Achievement not found' });
    res.json({ data: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
