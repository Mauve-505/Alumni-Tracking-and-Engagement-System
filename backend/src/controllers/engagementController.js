const pool = require('../config/db');

function validId(value) {
  const validType =
    (typeof value === 'number' && Number.isInteger(value)) ||
    (typeof value === 'string' && /^\d+$/.test(value));
  return validType && Number(value) > 0 && Number(value) <= 2147483647;
}

function sendError(res, err) {
  console.error(err);
  return res.status(500).json({ error: 'Server error' });
}

exports.listPosts = async (req, res) => {
  try {
    const includeDrafts = req.user?.role === 'admin' && req.query.include_drafts === 'true';
    const filter = includeDrafts
      ? ''
      : `WHERE p.status = 'published'
         OR (p.status = 'scheduled' AND p.scheduled_at IS NOT NULL AND p.scheduled_at <= NOW())`;
    const result = await pool.query(
      `SELECT p.id, p.title, p.content, p.type, p.category,
              p.image_url, p.featured, p.status, p.scheduled_at, p.published_at,
              u.email AS author_email
       FROM posts p
       LEFT JOIN users u ON u.id = p.author_id
       ${filter}
       ORDER BY COALESCE(p.published_at, p.scheduled_at, '1900-01-01'::timestamp) DESC, p.id DESC`
    );
    res.json({ data: result.rows });
  } catch (err) {
    sendError(res, err);
  }
};

exports.createPost = async (req, res) => {
  const { title, content, type = 'news', category, image_url, featured = false, status = 'published', scheduled_at } = req.body;
  if (typeof title !== 'string' || !title.trim() || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'title and content are required' });
  }
  if (!['news', 'update'].includes(type)) {
    return res.status(400).json({ error: "type must be 'news' or 'update'" });
  }
  if (!['draft', 'scheduled', 'published'].includes(status)) {
    return res.status(400).json({ error: "status must be 'draft', 'scheduled', or 'published'" });
  }
  if (status === 'scheduled' && (!scheduled_at || Number.isNaN(Date.parse(scheduled_at)))) {
    return res.status(400).json({ error: 'scheduled_at is required for scheduled posts' });
  }
  if ([category, image_url].some((field) => field !== undefined && field !== null && typeof field !== 'string')) {
    return res.status(400).json({ error: 'category and image_url must be strings' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO posts (author_id, title, content, type, category, image_url, featured, status, scheduled_at, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        req.user.id,
        title.trim(),
        content.trim(),
        type,
        category ?? null,
        image_url ?? null,
        Boolean(featured),
        status,
        status === 'scheduled' ? scheduled_at : null,
        status === 'published' ? new Date() : null,
      ]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) {
    sendError(res, err);
  }
};

exports.updatePost = async (req, res) => {
  const { id } = req.params;
  const { title, content, type, category, image_url, featured, status, scheduled_at } = req.body;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid post id' });
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return res.status(400).json({ error: 'title cannot be empty' });
  }
  if (content !== undefined && (typeof content !== 'string' || !content.trim())) {
    return res.status(400).json({ error: 'content cannot be empty' });
  }
  if (type !== undefined && !['news', 'update'].includes(type)) {
    return res.status(400).json({ error: "type must be 'news' or 'update'" });
  }
  if (status !== undefined && !['draft', 'scheduled', 'published'].includes(status)) {
    return res.status(400).json({ error: "status must be 'draft', 'scheduled', or 'published'" });
  }
  if (status === 'scheduled' && (!scheduled_at || Number.isNaN(Date.parse(scheduled_at)))) {
    return res.status(400).json({ error: 'scheduled_at is required for scheduled posts' });
  }
  if ([category, image_url].some((field) => field !== undefined && field !== null && typeof field !== 'string')) {
    return res.status(400).json({ error: 'category and image_url must be strings' });
  }
  if ([title, content, type, category, image_url, featured, status, scheduled_at].every((field) => field === undefined)) {
    return res.status(400).json({ error: 'At least one post field is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE posts SET
         title = COALESCE($1, title),
         content = COALESCE($2, content),
         type = COALESCE($3, type),
         category = CASE WHEN $4 THEN $5 ELSE category END,
         image_url = CASE WHEN $6 THEN $7 ELSE image_url END,
         status = COALESCE($8, status),
         scheduled_at = CASE
           WHEN $8 = 'scheduled' THEN $9::timestamp
           ELSE NULL
         END,
         published_at = CASE
           WHEN $8 = 'published' THEN COALESCE(published_at, NOW())
           ELSE published_at
         END,
         featured = COALESCE($10, featured)
       WHERE id = $11 RETURNING *`,
      [
        title === undefined ? null : title.trim(),
        content === undefined ? null : content.trim(),
        type ?? null,
        category !== undefined,
        category ?? null,
        image_url !== undefined,
        image_url ?? null,
        status ?? null,
        status === 'scheduled' ? scheduled_at : null,
        featured ?? null,
        id,
      ]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Post not found' });
    res.json({ data: result.rows[0] });
  } catch (err) {
    sendError(res, err);
  }
};

exports.deletePost = async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid post id' });
  try {
    const result = await pool.query('DELETE FROM posts WHERE id = $1 RETURNING id', [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Post not found' });
    res.json({ data: { id: result.rows[0].id } });
  } catch (err) {
    sendError(res, err);
  }
};

exports.listEvents = async (req, res) => {
  try {
    let profileFilter = null;
    if (req.user?.profileId) {
      const profile = await pool.query(
        'SELECT college, graduation_year FROM alumni_profiles WHERE id = $1',
        [req.user.profileId]
      );
      if (profile.rows.length) profileFilter = profile.rows[0];
    }

    const includeDrafts = req.user?.role === 'admin' && req.query.include_drafts === 'true';
    const conditions = [];
    const values = [];
    if (!includeDrafts) conditions.push("e.status = 'published'");
    if (profileFilter) {
      values.push(profileFilter.college, profileFilter.graduation_year);
      conditions.push(`(e.target_college IS NULL OR e.target_college = $${values.length - 1})`);
      conditions.push(`(e.target_batch IS NULL OR e.target_batch = $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    let myRsvpSelect = 'NULL::text AS my_response';
    if (req.user?.profileId) {
      values.push(req.user.profileId);
      myRsvpSelect = `(SELECT r2.response FROM event_rsvps r2
                       WHERE r2.event_id = e.id AND r2.profile_id = $${values.length}) AS my_response`;
    }

    const result = await pool.query(
      `SELECT e.id, e.title, e.description, e.location, e.event_date,
              e.start_time, e.end_time, e.rsvp_deadline, e.category, e.organizer,
              e.agenda, e.image_url, e.target_college, e.target_batch,
              e.status, e.created_at, e.updated_at,
              ${myRsvpSelect},
              COUNT(r.id) FILTER (WHERE r.response <> 'declined')::int AS rsvp_count,
              COUNT(r.id) FILTER (WHERE r.response = 'going')::int AS going_count,
              COUNT(r.id) FILTER (WHERE r.response = 'maybe')::int AS maybe_count,
              COUNT(r.id) FILTER (WHERE r.response = 'declined')::int AS declined_count,
              COUNT(r.id) FILTER (WHERE r.attended = TRUE)::int AS attended_count
       FROM events e
       LEFT JOIN event_rsvps r ON r.event_id = e.id
       ${where}
       GROUP BY e.id
       ORDER BY e.event_date ASC, e.id ASC`,
      values
    );
    res.json({ data: result.rows });
  } catch (err) {
    sendError(res, err);
  }
};

exports.createEvent = async (req, res) => {
  const {
    title, description, location, event_date,
    start_time, end_time, rsvp_deadline, category, organizer, agenda,
    image_url, target_college, target_batch, status = 'published',
  } = req.body;
  if (typeof title !== 'string' || !title.trim() || !event_date || Number.isNaN(Date.parse(event_date))) {
    return res.status(400).json({ error: 'A title and valid event_date are required' });
  }
  if ([description, location, image_url, target_college, category, organizer].some((field) => field !== undefined && field !== null && typeof field !== 'string')) {
    return res.status(400).json({ error: 'Text fields must be strings' });
  }
  if (target_batch !== undefined && target_batch !== null && (!Number.isInteger(Number(target_batch)) || Number(target_batch) < 1900 || Number(target_batch) > 2200)) {
    return res.status(400).json({ error: 'target_batch must be a valid year' });
  }
  if (!['draft', 'published'].includes(status)) {
    return res.status(400).json({ error: "status must be 'draft' or 'published'" });
  }
  if (agenda !== undefined && agenda !== null && !Array.isArray(agenda)) {
    return res.status(400).json({ error: 'agenda must be a list' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO events
         (title, description, location, event_date, start_time, end_time, rsvp_deadline,
          category, organizer, agenda, image_url, target_college, target_batch, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [
        title.trim(), description ?? null, location ?? null, event_date,
        start_time ?? null, end_time ?? null, rsvp_deadline ?? null,
        category ?? null, organizer ?? null,
        agenda === undefined || agenda === null ? null : JSON.stringify(agenda),
        image_url ?? null, target_college ?? null, target_batch ?? null, status, req.user.id,
      ]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) {
    sendError(res, err);
  }
};

exports.updateEvent = async (req, res) => {
  const { id } = req.params;
  const {
    title, description, location, event_date,
    start_time, end_time, rsvp_deadline, category, organizer, agenda,
    image_url, target_college, target_batch, status,
  } = req.body;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid event id' });
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return res.status(400).json({ error: 'title cannot be empty' });
  }
  if (event_date !== undefined && Number.isNaN(Date.parse(event_date))) {
    return res.status(400).json({ error: 'event_date must be a valid date' });
  }
  if ([description, location, image_url, target_college, category, organizer].some((field) => field !== undefined && field !== null && typeof field !== 'string')) {
    return res.status(400).json({ error: 'Text fields must be strings' });
  }
  if (target_batch !== undefined && target_batch !== null && (!Number.isInteger(Number(target_batch)) || Number(target_batch) < 1900 || Number(target_batch) > 2200)) {
    return res.status(400).json({ error: 'target_batch must be a valid year' });
  }
  if (status !== undefined && !['draft', 'published'].includes(status)) {
    return res.status(400).json({ error: "status must be 'draft' or 'published'" });
  }
  if (agenda !== undefined && agenda !== null && !Array.isArray(agenda)) {
    return res.status(400).json({ error: 'agenda must be a list' });
  }

  const changes = {
    title, description, location, event_date,
    start_time, end_time, rsvp_deadline, category, organizer, agenda,
    image_url, target_college, target_batch, status,
  };
  const entries = Object.entries(changes).filter(([, value]) => value !== undefined);
  if (!entries.length) return res.status(400).json({ error: 'At least one event field is required' });

  const values = [];
  const assignments = entries.map(([column, value]) => {
    const parameter = column === 'agenda' && value !== null
      ? JSON.stringify(value)
      : column === 'target_batch' && value !== null
        ? Number(value)
        : value;
    values.push(parameter);
    return `${column} = $${values.length}`;
  });
  values.push(id);

  try {
    const result = await pool.query(
      `UPDATE events SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Event not found' });
    res.json({ data: result.rows[0] });
  } catch (err) {
    sendError(res, err);
  }
};

exports.deleteEvent = async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid event id' });
  try {
    const result = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id', [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Event not found' });
    res.json({ data: { id: result.rows[0].id } });
  } catch (err) {
    sendError(res, err);
  }
};

exports.submitRsvp = async (req, res) => {
  const { id: eventId } = req.params;
  const { response } = req.body;
  if (!validId(eventId)) return res.status(400).json({ error: 'Invalid event id' });
  if (!['going', 'maybe', 'declined'].includes(response)) {
    return res.status(400).json({ error: "response must be 'going', 'maybe', or 'declined'" });
  }

  try {
    const event = await pool.query('SELECT id FROM events WHERE id = $1', [eventId]);
    if (!event.rows.length) return res.status(404).json({ error: 'Event not found' });

    let rsvp = null;
    if (response === 'declined') {
      // Cancelling removes the RSVP so attendee counts go back down.
      await pool.query(
        'DELETE FROM event_rsvps WHERE event_id = $1 AND profile_id = $2',
        [eventId, req.user.profileId]
      );
    } else {
      const result = await pool.query(
        `INSERT INTO event_rsvps (event_id, profile_id, response)
         VALUES ($1, $2, $3)
         ON CONFLICT (event_id, profile_id)
         DO UPDATE SET response = EXCLUDED.response
         RETURNING *`,
        [eventId, req.user.profileId, response]
      );
      rsvp = result.rows[0];
    }

    const counts = await pool.query(
      `SELECT COUNT(*) FILTER (WHERE response <> 'declined')::int AS total,
              COUNT(*) FILTER (WHERE response = 'going')::int AS going,
              COUNT(*) FILTER (WHERE response = 'maybe')::int AS maybe,
              COUNT(*) FILTER (WHERE response = 'declined')::int AS declined,
              COUNT(*) FILTER (WHERE attended = TRUE)::int AS attended
       FROM event_rsvps WHERE event_id = $1`,
      [eventId]
    );
    res.json({ data: { rsvp, counts: counts.rows[0] } });
  } catch (err) {
    sendError(res, err);
  }
};

exports.listRsvps = async (req, res) => {
  const eventId = req.params.id || req.query.event_id;
  if (eventId !== undefined && !validId(eventId)) {
    return res.status(400).json({ error: 'Invalid event id' });
  }
  try {
    if (eventId !== undefined) {
      const event = await pool.query('SELECT id FROM events WHERE id = $1', [eventId]);
      if (!event.rows.length) return res.status(404).json({ error: 'Event not found' });
    }
    const values = eventId === undefined ? [] : [eventId];
    const filter = eventId === undefined ? '' : 'WHERE e.id = $1';
    const result = await pool.query(
      `SELECT r.id, r.event_id, e.title AS event_title, e.event_date,
              r.profile_id, p.first_name, p.last_name, p.college,
              p.graduation_year, u.email, r.response, r.attended, r.registered_at
       FROM event_rsvps r
       JOIN events e ON e.id = r.event_id
       JOIN alumni_profiles p ON p.id = r.profile_id
       JOIN users u ON u.id = p.user_id
       ${filter}
       ORDER BY e.event_date ASC, p.last_name ASC, p.first_name ASC`,
      values
    );
    res.json({ data: result.rows });
  } catch (err) {
    sendError(res, err);
  }
};

exports.markAttendance = async (req, res) => {
  const { id: eventId } = req.params;
  const { profile_id, attended } = req.body;
  if (!validId(eventId) || !validId(profile_id)) {
    return res.status(400).json({ error: 'Valid event id and profile_id are required' });
  }
  if (typeof attended !== 'boolean') {
    return res.status(400).json({ error: 'attended must be a boolean' });
  }
  try {
    const result = await pool.query(
      `UPDATE event_rsvps SET attended = $1
       WHERE event_id = $2 AND profile_id = $3
       RETURNING *`,
      [attended, eventId, profile_id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'RSVP not found' });
    res.json({ data: result.rows[0] });
  } catch (err) {
    sendError(res, err);
  }
};