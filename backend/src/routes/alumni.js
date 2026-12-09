const router = require('express').Router();
const { getAlumni, getAlumniById, updateAlumni } = require('../controllers/alumniController');
const employment = require('../controllers/employmentController');
const education = require('../controllers/educationController');
const upload = require('../controllers/uploadController');
const { rawFile } = require('./uploads');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', optionalAuth, getAlumni);
router.get('/:id', optionalAuth, getAlumniById);
router.put('/:id', requireAuth, validate(schemas.profileUpdate), updateAlumni);

router.post('/:id/photo', requireAuth, uploadLimiter, rawFile, upload.profilePhoto);
router.post('/:id/certificate', requireAuth, uploadLimiter, rawFile, upload.certificate);
router.get('/:id/certificate', requireAuth, upload.viewCertificate);

router.get('/:profileId/employment', employment.list);
router.post('/:profileId/employment', requireAuth, validate(schemas.employmentCreate), employment.add);
router.get('/:profileId/education', education.list);
router.post('/:profileId/education', requireAuth, validate(schemas.educationCreate), education.add);

module.exports = router;
