const router = require('express').Router();
const { register, login } = require('../controllers/authController');
const { authLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.post('/register', authLimiter, validate(schemas.register), register);
router.post('/login', authLimiter, validate(schemas.login), login);

module.exports = router;
