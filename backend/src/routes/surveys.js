const router = require('express').Router();
const surveys = require('../controllers/surveyController');

router.post('/surveys', surveys.createSurvey);
router.get('/surveys', surveys.listSurveys);
router.get('/surveys/:id', surveys.getSurvey);
router.post('/surveys/:id/answers', surveys.submitSurveyAnswers);
router.get('/surveys/:id/results', surveys.surveyResults);
router.post('/alumni/survey-census', surveys.submitCensus);
router.post('/alumni/survey-census/answer', surveys.submitCensus);

module.exports = router;
