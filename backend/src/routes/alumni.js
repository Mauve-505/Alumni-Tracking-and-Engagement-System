const router = require('express').Router();
const { getAlumni, getAlumniById, updateAlumni } = require('../controllers/alumniController');
const employment = require('../controllers/employmentController');
const education = require('../controllers/educationController');
const upload = require('../controllers/uploadController');
const { rawFile } = require('./uploads');
const { uploadLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', getAlumni);
router.get('/:id', getAlumniById);
router.put('/:id', validate(schemas.profileUpdate), updateAlumni);

router.post('/:id/photo', uploadLimiter, rawFile, upload.profilePhoto);
router.post('/:id/certificate', uploadLimiter, rawFile, upload.certificate);
router.get('/:id/certificate', upload.viewCertificate);

router.get('/:profileId/employment', employment.list);
router.post('/:profileId/employment', validate(schemas.employmentCreate), employment.add);
router.get('/:profileId/education', education.list);
router.post('/:profileId/education', validate(schemas.educationCreate), education.add);

module.exports = router;
