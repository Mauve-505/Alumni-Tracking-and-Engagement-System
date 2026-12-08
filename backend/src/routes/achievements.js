const router = require('express').Router();
const achievements = require('../controllers/achievementController');

router.get('/', achievements.listAchievements);
router.get('/achievements', achievements.listAchievements);
router.post('/achievements', achievements.createAchievement);
router.patch('/achievements/:id/feature', achievements.featureAchievement);

module.exports = router;
