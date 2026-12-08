const pool = require('../config/db');
const { checkAdmin } = require('../utils/access');

function validId(value) {
  return (typeof value === 'number' && Number.isInteger(value)) ||
    (typeof value === 'string' && /^\d+$/.test(value));
}

async function getProfileForUser(requesterId) {
  if (!validId(requesterId)) return null;
  const result = await pool.query(
    "SELECT p.id, p.first_name, p.last_name, u.email FROM alumni_profiles p JOIN users u ON u.id = p.user_id WHERE u.id = $1 AND u.role = 'alumni'",
    [requesterId]
  );
  return result.rows[0] || null;
}

exports.createSurvey = async (req, res) => {
  const { requester_id, title, description, status = 'draft', opens_at, closes_at, questions = [] } = req.body;
  if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'title is required' });
  if (!['draft', 'open', 'closed'].includes(status)) return res.status(400).json({ error: 'Invalid survey status' });
  if (!Array.isArray(questions) || questions.length > 100) return res.status(400).json({ error: 'questions must be a list' });
  if ([opens_at, closes_at].some((date) => date !== undefined && date !== null && Number.isNaN(Date.parse(date)))) {
    return res.status(400).json({ error: 'Survey dates must be valid timestamps' });
  }
  if (questions.some((q) =>
    !q || typeof q.question_text !== 'string' || !q.question_text.trim() ||
    !['single_choice', 'multiple_choice', 'text', 'rating'].includes(q.question_type) ||
    (['single_choice', 'multiple_choice'].includes(q.question_type) &&
      (!Array.isArray(q.options) || !q.options.length || !q.options.every((option) => typeof option === 'string' && option.trim())))
  )) {
    return res.status(400).json({ error: 'Invalid survey question or choices' });
  }
  try {
    const access = await checkAdmin(requester_id);
    if (!access.ok) return res.status(access.status).json({ error: access.error });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const survey = await client.query(
        `INSERT INTO surveys (title, description, status, opens_at, closes_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [title.trim(), description?.trim() || null, status, opens_at || null, closes_at || null, requester_id]
      );
      for (let i = 0; i < questions.length; i += 1) {
        const q = questions[i];
        await client.query(
          `INSERT INTO survey_questions
           (survey_id, question_text, question_type, options, is_required, position)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [survey.rows[0].id, q.question_text.trim(), q.question_type,
            q.options || null, q.is_required !== false, i]
        );
      }
      await client.query('COMMIT');
      res.status(201).json({ data: survey.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.listSurveys = async (req, res) => {
  try {
    const access = req.query.requester_id ? await checkAdmin(req.query.requester_id) : { ok: false };
    const where = access.ok
      ? ''
      : `WHERE status = 'open' AND (opens_at IS NULL OR opens_at <= NOW()) AND (closes_at IS NULL OR closes_at >= NOW())`;
    const result = await pool.query(
      `SELECT s.*, COUNT(DISTINCT q.id)::int AS question_count,
              COUNT(DISTINCT r.id)::int AS response_count
       FROM surveys s
       LEFT JOIN survey_questions q ON q.survey_id = s.id
       LEFT JOIN survey_responses r ON r.survey_id = s.id
       ${where}
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getSurvey = async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid survey id' });
  try {
    const survey = await pool.query('SELECT * FROM surveys WHERE id = $1', [id]);
    if (!survey.rows.length) return res.status(404).json({ error: 'Survey not found' });
    const access = req.query.requester_id ? await checkAdmin(req.query.requester_id) : { ok: false };
    const active = survey.rows[0].status === 'open' &&
      (!survey.rows[0].opens_at || new Date(survey.rows[0].opens_at) <= new Date()) &&
      (!survey.rows[0].closes_at || new Date(survey.rows[0].closes_at) >= new Date());
    if (!access.ok && !active) return res.status(403).json({ error: 'Survey is not open' });
    const questions = await pool.query(
      'SELECT * FROM survey_questions WHERE survey_id = $1 ORDER BY position ASC, id ASC',
      [id]
    );
    res.json({ data: { ...survey.rows[0], questions: questions.rows } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.submitSurveyAnswers = async (req, res) => {
  const { id } = req.params;
  const { requester_id, answers } = req.body;
  if (!validId(id) || !validId(requester_id) || !answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return res.status(400).json({ error: 'Valid survey id, requester_id, and answers are required' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const survey = await client.query(
      `SELECT * FROM surveys WHERE id = $1
       AND status = 'open'
       AND (opens_at IS NULL OR opens_at <= NOW())
       AND (closes_at IS NULL OR closes_at >= NOW())`,
      [id]
    );
    if (!survey.rows.length) throw Object.assign(new Error('Survey is not open'), { status: 404 });
    const profile = await getProfileForUser(requester_id);
    if (!profile) throw Object.assign(new Error('Alumni profile not found'), { status: 404 });
    const questions = await client.query('SELECT * FROM survey_questions WHERE survey_id = $1', [id]);
    const questionIds = new Set(questions.rows.map((question) => String(question.id)));
    if (Object.keys(answers).some((questionId) => !questionIds.has(questionId))) {
      throw Object.assign(new Error('Answers include a question outside this survey'), { status: 400 });
    }
    for (const question of questions.rows) {
      if (question.is_required && (
        answers[question.id] === undefined ||
        answers[question.id] === null ||
        answers[question.id] === '' ||
        (Array.isArray(answers[question.id]) && answers[question.id].length === 0)
      )) {
        throw Object.assign(new Error(`Answer required for question ${question.id}`), { status: 400 });
      }
      const answer = answers[question.id];
      if (answer === undefined || answer === null) continue;
      if (question.question_type === 'text' && typeof answer !== 'string') {
        throw Object.assign(new Error(`Answer for question ${question.id} must be text`), { status: 400 });
      }
      if (question.question_type === 'rating' && (!Number.isFinite(Number(answer)) || Number(answer) < 1 || Number(answer) > 5)) {
        throw Object.assign(new Error(`Answer for question ${question.id} must be a rating from 1 to 5`), { status: 400 });
      }
      if (question.question_type === 'single_choice' && !question.options.includes(answer)) {
        throw Object.assign(new Error(`Answer for question ${question.id} is not a valid choice`), { status: 400 });
      }
      if (question.question_type === 'multiple_choice' &&
        (!Array.isArray(answer) || answer.some((choice) => !question.options.includes(choice)))) {
        throw Object.assign(new Error(`Answer for question ${question.id} contains an invalid choice`), { status: 400 });
      }
    }
    const response = await client.query(
      `INSERT INTO survey_responses (survey_id, profile_id)
       VALUES ($1,$2)
       ON CONFLICT (survey_id, profile_id) DO UPDATE SET submitted_at = NOW()
       RETURNING id`,
      [id, profile.id]
    );
    await client.query('DELETE FROM survey_answers WHERE response_id = $1', [response.rows[0].id]);
    for (const question of questions.rows) {
      if (answers[question.id] !== undefined) {
        await client.query(
          'INSERT INTO survey_answers (response_id, question_id, answer) VALUES ($1,$2,$3)',
          [response.rows[0].id, question.id, JSON.stringify(answers[question.id])]
        );
      }
    }
    await client.query('COMMIT');
    res.json({ data: { survey_id: Number(id), profile_id: profile.id, submitted: true } });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
};

exports.surveyResults = async (req, res) => {
  const { id } = req.params;
  const { requester_id } = req.query;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid survey id' });
  try {
    const access = await checkAdmin(requester_id);
    if (!access.ok) return res.status(access.status).json({ error: access.error });
    const survey = await pool.query('SELECT * FROM surveys WHERE id = $1', [id]);
    if (!survey.rows.length) return res.status(404).json({ error: 'Survey not found' });
    const questions = await pool.query(
      `SELECT q.*, COUNT(a.id)::int AS answer_count,
              COALESCE(json_agg(a.answer) FILTER (WHERE a.id IS NOT NULL), '[]') AS answers
       FROM survey_questions q
       LEFT JOIN survey_answers a ON a.question_id = q.id
       WHERE q.survey_id = $1
       GROUP BY q.id
       ORDER BY q.position ASC, q.id ASC`,
      [id]
    );
    const responses = await pool.query(
      'SELECT COUNT(*)::int AS count FROM survey_responses WHERE survey_id = $1',
      [id]
    );
    res.json({ data: { survey: survey.rows[0], response_count: responses.rows[0].count, questions: questions.rows } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.submitCensus = async (req, res) => {
  const payload = req.body;
  const { requester_id, email } = payload;
  if (!email || typeof email !== 'string') return res.status(400).json({ error: 'email is required' });
  try {
    const result = await pool.query(
      `UPDATE alumni_profiles p SET
         first_name = COALESCE($1, p.first_name),
         last_name = COALESCE($2, p.last_name),
         college = COALESCE($3, p.college),
         graduation_year = COALESCE($4, p.graduation_year),
         program = COALESCE($5, p.program),
         phone = COALESCE($6, p.phone),
         address = COALESCE($7, p.address),
         employment_status = COALESCE($8, p.employment_status),
         updated_at = NOW()
       FROM users u
       WHERE p.user_id = u.id
         AND ($9::int IS NULL OR u.id = $9)
         AND u.email = $10
       RETURNING p.id`,
      [
        payload.first_name || null,
        payload.last_name || null,
        payload.college || null,
        payload.graduation_year ? Number(payload.graduation_year) : null,
        payload.course_completed || payload.degree || null,
        payload.contact_number || null,
        payload.current_location || null,
        payload.employment_status || null,
        validId(requester_id) ? Number(requester_id) : null,
        email,
      ]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Alumni profile not found' });

    let census = await pool.query("SELECT id FROM surveys WHERE title = 'Alumni Census' ORDER BY id ASC LIMIT 1");
    if (!census.rows.length) {
      const creator = await pool.query(
        'SELECT id FROM users ORDER BY CASE WHEN role = $1 THEN 0 ELSE 1 END, id ASC LIMIT 1',
        ['admin']
      );
      if (!creator.rows.length) return res.status(400).json({ error: 'Cannot initialize census without a user' });
      census = await pool.query(
        `INSERT INTO surveys (title, description, status, created_by)
         VALUES ('Alumni Census', 'Official alumni census', 'open', $1)
         RETURNING id`,
        [creator.rows[0].id]
      );
    }
    await pool.query(
      `INSERT INTO survey_responses (survey_id, profile_id)
       VALUES ($1,$2)
       ON CONFLICT (survey_id, profile_id) DO UPDATE SET submitted_at = NOW()`,
      [census.rows[0].id, result.rows[0].id]
    );
    res.status(201).json({ data: { profile_id: result.rows[0].id, census: payload } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
