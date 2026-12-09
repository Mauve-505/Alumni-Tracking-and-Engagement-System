const router = require('express').Router();
const achievements = require('../controllers/achievementController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/', achievements.listAchievements);
router.get('/achievements', achievements.listAchievements);
router.post('/achievements', validate(schemas.achievementCreate), achievements.createAchievement);
router.patch('/achievements/:id/feature', validate(schemas.achievementFeature), achievements.featureAchievement);

module.exports = router;
