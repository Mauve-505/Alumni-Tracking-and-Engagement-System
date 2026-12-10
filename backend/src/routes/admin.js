const router = require('express').Router();
const admin = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

const adminOnly = [requireAuth, requireAdmin];

router.get('/admin/pending', ...adminOnly, admin.getPending);
router.get('/admin/dashboard', ...adminOnly, admin.getDashboard);
router.get('/admin/audit-log', ...adminOnly, admin.getAuditLog);
router.get('/admin/records', ...adminOnly, admin.getRecords);
router.delete('/admin/records/:id', ...adminOnly, admin.deleteRecord);
router.patch('/admin/records/:id/access', ...adminOnly, validate(schemas.accountAccess), admin.setAccountAccess);
router.post('/admin/verify-bulk', ...adminOnly, validate(schemas.bulkVerify), admin.bulkVerify);
router.patch('/alumni/:id/status', ...adminOnly, validate(schemas.setStatus), admin.setStatus);

module.exports = router;
