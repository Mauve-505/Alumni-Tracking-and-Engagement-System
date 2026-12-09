const router = require('express').Router();
const admin = require('../controllers/adminController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/admin/pending', admin.getPending);
router.get('/admin/dashboard', admin.getDashboard);
router.get('/admin/audit-log', admin.getAuditLog);
router.get('/admin/records', admin.getRecords);
router.delete('/admin/records/:id', validate(schemas.deleteRecord), admin.deleteRecord);
router.post('/admin/verify-bulk', validate(schemas.bulkVerify), admin.bulkVerify);
router.patch('/alumni/:id/status', validate(schemas.setStatus), admin.setStatus);

module.exports = router;
