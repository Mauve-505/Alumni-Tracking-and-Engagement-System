const router = require('express').Router();
const institutions = require('../controllers/institutionController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', institutions.list);
router.post('/', validate(schemas.institutionCreate), institutions.create);

module.exports = router;
