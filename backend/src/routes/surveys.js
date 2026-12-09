const router = require('express').Router();
const surveys = require('../controllers/surveyController');
const { requireAuth, requireAdmin, requireAlumniProfile, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.post('/surveys', requireAuth, requireAdmin, validate(schemas.surveyCreate), surveys.createSurvey);
router.get('/surveys', optionalAuth, surveys.listSurveys);
router.get('/surveys/:id', optionalAuth, surveys.getSurvey);
router.post('/surveys/:id/answers', requireAuth, requireAlumniProfile, validate(schemas.surveyAnswers), surveys.submitSurveyAnswers);
router.get('/surveys/:id/results', requireAuth, requireAdmin, surveys.surveyResults);
router.get('/admin/census-submissions', requireAuth, requireAdmin, surveys.listCensusSubmissions);
router.patch('/admin/census-submissions/:id', requireAuth, requireAdmin, validate(schemas.censusReview), surveys.reviewCensusSubmission);
router.post('/alumni/survey-census', requireAuth, requireAlumniProfile, validate(schemas.census), surveys.submitCensus);
router.post('/alumni/survey-census/answer', requireAuth, requireAlumniProfile, validate(schemas.census), surveys.submitCensus);

module.exports = router;
