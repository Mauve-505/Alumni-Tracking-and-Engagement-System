const router = require('express').Router();
const engagement = require('../controllers/engagementController');
const { requireAuth, requireAdmin, requireAlumniProfile, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/posts', optionalAuth, engagement.listPosts);
router.post('/posts', requireAuth, requireAdmin, validate(schemas.postCreate), engagement.createPost);
router.put('/posts/:id', requireAuth, requireAdmin, validate(schemas.postUpdate), engagement.updatePost);
router.patch('/posts/:id', requireAuth, requireAdmin, validate(schemas.postUpdate), engagement.updatePost);
router.delete('/posts/:id', requireAuth, requireAdmin, engagement.deletePost);

router.get('/events', optionalAuth, engagement.listEvents);
router.post('/events', requireAuth, requireAdmin, validate(schemas.eventCreate), engagement.createEvent);
router.put('/events/:id', requireAuth, requireAdmin, validate(schemas.eventUpdate), engagement.updateEvent);
router.patch('/events/:id', requireAuth, requireAdmin, validate(schemas.eventUpdate), engagement.updateEvent);
router.delete('/events/:id', requireAuth, requireAdmin, engagement.deleteEvent);
router.post('/events/:id/rsvp', requireAuth, requireAlumniProfile, validate(schemas.rsvp), engagement.submitRsvp);
router.get('/events/:id/rsvps', requireAuth, requireAdmin, engagement.listRsvps);
router.patch('/events/:id/attendance', requireAuth, requireAdmin, validate(schemas.attendance), engagement.markAttendance);
router.get('/admin/rsvps', requireAuth, requireAdmin, engagement.listRsvps);

module.exports = router;
