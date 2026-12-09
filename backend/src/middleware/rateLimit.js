const rateLimit = require('express-rate-limit');
const { optionalEnv } = require('../config/env');

function positiveInt(name, fallback) {
  const value = Number(optionalEnv(name, String(fallback)));
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function createLimiter({ windowMs, limitName, defaultLimit, message }) {
  return rateLimit({
    windowMs,
    limit: positiveInt(limitName, defaultLimit),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
    // Tests or controlled demos may disable limits explicitly.
    skip: () => optionalEnv('RATE_LIMIT_DISABLED') === 'true',
  });
}

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limitName: 'RATE_LIMIT_API_MAX',
  defaultLimit: 300,
  message: 'Too many requests. Please try again later.',
});

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limitName: 'RATE_LIMIT_AUTH_MAX',
  defaultLimit: 20,
  message: 'Too many authentication attempts. Please try again later.',
});

const uploadLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limitName: 'RATE_LIMIT_UPLOAD_MAX',
  defaultLimit: 30,
  message: 'Too many uploads. Please try again later.',
});

module.exports = { apiLimiter, authLimiter, uploadLimiter };
