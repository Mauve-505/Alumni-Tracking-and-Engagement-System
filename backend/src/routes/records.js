const router = require('express').Router();
const employment = require('../controllers/employmentController');
const education = require('../controllers/educationController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.put('/employment/:id', validate(schemas.employmentUpdate), employment.update);
router.delete('/employment/:id', employment.remove);
router.put('/education/:id', validate(schemas.educationUpdate), education.update);
router.delete('/education/:id', education.remove);

module.exports = router;
