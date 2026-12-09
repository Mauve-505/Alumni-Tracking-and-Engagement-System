const router = require('express').Router();
const employment = require('../controllers/employmentController');
const education = require('../controllers/educationController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.put('/employment/:id', requireAuth, validate(schemas.employmentUpdate), employment.update);
router.delete('/employment/:id', requireAuth, employment.remove);
router.put('/education/:id', requireAuth, validate(schemas.educationUpdate), education.update);
router.delete('/education/:id', requireAuth, education.remove);

module.exports = router;
