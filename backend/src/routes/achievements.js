const router = require('express').Router();
const achievements = require('../controllers/achievementController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', achievements.listAchievements);
router.get('/achievements', achievements.listAchievements);
router.post('/achievements', requireAuth, requireAdmin, validate(schemas.achievementCreate), achievements.createAchievement);
router.patch('/achievements/:id/feature', requireAuth, requireAdmin, validate(schemas.achievementFeature), achievements.featureAchievement);

module.exports = router;
