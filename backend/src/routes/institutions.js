const router = require('express').Router();
const institutions = require('../controllers/institutionController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', institutions.list);
router.post('/', requireAuth, requireAdmin, validate(schemas.institutionCreate), institutions.create);

module.exports = router;
