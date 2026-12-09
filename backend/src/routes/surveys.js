const router = require('express').Router();
const surveys = require('../controllers/surveyController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.post('/surveys', validate(schemas.surveyCreate), surveys.createSurvey);
router.get('/surveys', surveys.listSurveys);
router.get('/surveys/:id', surveys.getSurvey);
router.post('/surveys/:id/answers', validate(schemas.surveyAnswers), surveys.submitSurveyAnswers);
router.get('/surveys/:id/results', surveys.surveyResults);
router.post('/alumni/survey-census', validate(schemas.census), surveys.submitCensus);
router.post('/alumni/survey-census/answer', validate(schemas.census), surveys.submitCensus);

module.exports = router;
