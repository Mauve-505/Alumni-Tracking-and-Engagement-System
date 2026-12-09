const pool = require('../config/db');
const { logAction } = require('../utils/audit');

function validId(value) {
  return (typeof value === 'number' && Number.isInteger(value)) ||
    (typeof value === 'string' && /^\d+$/.test(value));
}

exports.createSurvey = async (req, res) => {
  const { title, description, status = 'draft', opens_at, closes_at, questions = [] } = req.body;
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const survey = await client.query(
        `INSERT INTO surveys (title, description, status, opens_at, closes_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [title.trim(), description?.trim() || null, status, opens_at || null, closes_at || null, req.user.id]
      );
      for (let i = 0; i < questions.length; i += 1) {
        const q = questions[i];
        await client.query(
          `INSERT INTO survey_questions
           (survey_id, question_text, question_type, options, is_required, position)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [survey.rows[0].id, q.question_text.trim(), q.question_type,
            q.options ? JSON.stringify(q.options) : null, q.is_required !== false, i]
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
    const isAdmin = req.user?.role === 'admin';
    const where = isAdmin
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
    const isAdmin = req.user?.role === 'admin';
    const active = survey.rows[0].status === 'open' &&
      (!survey.rows[0].opens_at || new Date(survey.rows[0].opens_at) <= new Date()) &&
      (!survey.rows[0].closes_at || new Date(survey.rows[0].closes_at) >= new Date());
    if (!isAdmin && !active) return res.status(403).json({ error: 'Survey is not open' });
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
  const { answers } = req.body;
  if (!validId(id) || !answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return res.status(400).json({ error: 'Valid survey id and answers are required' });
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
      [id, req.user.profileId]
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
    res.json({ data: { survey_id: Number(id), profile_id: req.user.profileId, submitted: true } });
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
  if (!validId(id)) return res.status(400).json({ error: 'Invalid survey id' });
  try {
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
  try {
    const result = await pool.query(
      `INSERT INTO census_submissions (profile_id, payload)
       VALUES ($1, $2)
       RETURNING id, status, created_at`,
      [req.user.profileId, JSON.stringify(req.body)]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.listCensusSubmissions = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.profile_id, c.payload, c.status, c.review_note,
              c.reviewed_by, c.reviewed_at, c.created_at,
              p.first_name, p.last_name, u.email
       FROM census_submissions c
       JOIN alumni_profiles p ON p.id = c.profile_id
       JOIN users u ON u.id = p.user_id
       ORDER BY CASE WHEN c.status = 'pending' THEN 0 ELSE 1 END, c.created_at DESC
       LIMIT 200`
    );
    res.json({ data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.reviewCensusSubmission = async (req, res) => {
  const { id } = req.params;
  const { action, note } = req.body;
  if (!validId(id)) return res.status(400).json({ error: 'Invalid census id' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      'SELECT * FROM census_submissions WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (!found.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Census submission not found' });
    }
    const submission = found.rows[0];
    if (submission.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'This census submission was already reviewed' });
    }

    if (action === 'apply') {
      const payload = submission.payload;
      await client.query(
        `UPDATE alumni_profiles SET
           first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           middle_name = COALESCE($3, middle_name),
           college = COALESCE($4, college),
           graduation_year = COALESCE($5::int, graduation_year),
           program = COALESCE($6, program),
           phone = COALESCE($7, phone),
           address = COALESCE($8, address),
           employment_status = COALESCE($9, employment_status),
           updated_at = NOW()
         WHERE id = $10`,
        [
          payload.first_name || null,
          payload.last_name || null,
          payload.middle_name || null,
          payload.college || null,
          payload.graduation_year ? Number(payload.graduation_year) : null,
          payload.course_completed || payload.degree || null,
          payload.contact_number || null,
          payload.current_location || null,
          payload.employment_status || null,
          submission.profile_id,
        ]
      );
    }

    const status = action === 'apply' ? 'applied' : 'rejected';
    await client.query(
      `UPDATE census_submissions SET
         status = $1, review_note = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE id = $4`,
      [status, note || null, req.user.id, id]
    );
    await client.query('COMMIT');

    await logAction(req.user.id, `census_${action}`, 'census_submission', Number(id));
    res.json({ data: { id: Number(id), status } });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23514' || err.code === '22P02') {
      return res.status(400).json({ error: 'Census data could not be applied' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
};
