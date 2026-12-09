const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const crypto = require('crypto');
const { optionalEnv } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit');
const authRoutes = require('./routes/auth');
const alumniRoutes = require('./routes/alumni');
const recordRoutes = require('./routes/records');
const adminRoutes = require('./routes/admin');
const engagementRoutes = require('./routes/engagement');
const uploadRoutes = require('./routes/uploads');
const institutionRoutes = require('./routes/institutions');
const achievementRoutes = require('./routes/achievements');
const surveyRoutes = require('./routes/surveys');
const path = require('path');



const { UPLOAD_ROOT } = require('./utils/files');

const app = express();

const trustProxy = optionalEnv('TRUST_PROXY');
if (trustProxy) {
  app.set(
    'trust proxy',
    trustProxy === 'true' ? 1 : /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy
  );
}
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// Exact allowed origins only. Requests without an Origin header (curl,
// server-to-server) are allowed; browsers must come from the configured list.
const configuredOrigins = (optionalEnv('CORS_ORIGIN', '') || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = configuredOrigins.length
  ? configuredOrigins
  : optionalEnv('NODE_ENV', 'development') === 'production'
    ? []
    : ['http://localhost:5173'];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin || allowedOrigins.includes(origin)) return next();
  return res.status(403).json({ error: 'Origin not allowed' });
});

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(helmet());
app.use(express.json());
app.use('/api', apiLimiter);

// Public images (profile photos, post/event images). Certificates are NOT in these folders.
const uploadsDir = UPLOAD_ROOT;
const publicImage = (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // lets the frontend (other port) show them
  next();
};
app.use('/uploads/photos', publicImage, express.static(path.join(uploadsDir, 'photos')));
app.use('/uploads/images', publicImage, express.static(path.join(uploadsDir, 'images')));

app.use('/api/auth', authRoutes);
app.use('/api/alumni', alumniRoutes);
app.use('/api', recordRoutes);
app.use('/api', adminRoutes);
app.use('/api', engagementRoutes);
app.use('/api', uploadRoutes);
app.use('/api/institutions', institutionRoutes);
app.use('/api', achievementRoutes);
app.use('/api', surveyRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Friendly errors for bad uploads / bad JSON instead of an HTML stack trace
const PG_ERRORS = {
  23505: { status: 409, message: 'That record already exists' },
  23503: { status: 409, message: 'That record is still referenced or does not exist' },
  23514: { status: 400, message: 'That value is not allowed' },
  23502: { status: 400, message: 'A required field is missing' },
  '22P02': { status: 400, message: 'Invalid value format' },
};

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'File is too large (max 5 MB)' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  const pgError = PG_ERRORS[err.code];
  if (pgError) {
    return res.status(pgError.status).json({ error: pgError.message });
  }
  console.error(`[${req.id}]`, err);
  res.status(500).json({ error: 'Server error' });
});

module.exports = app;