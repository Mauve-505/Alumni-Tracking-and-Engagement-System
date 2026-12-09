const router = require('express').Router();
const engagement = require('../controllers/engagementController');
const { validate } = require('../middleware/validate');
const schemas = require('../validation/schemas');

router.get('/posts', engagement.listPosts);
router.post('/posts', validate(schemas.postCreate), engagement.createPost);
router.put('/posts/:id', validate(schemas.postUpdate), engagement.updatePost);
router.patch('/posts/:id', validate(schemas.postUpdate), engagement.updatePost);
router.delete('/posts/:id', engagement.deletePost);

router.get('/events', engagement.listEvents);
router.post('/events', validate(schemas.eventCreate), engagement.createEvent);
router.put('/events/:id', validate(schemas.eventUpdate), engagement.updateEvent);
router.patch('/events/:id', validate(schemas.eventUpdate), engagement.updateEvent);
router.delete('/events/:id', engagement.deleteEvent);
router.post('/events/:id/rsvp', validate(schemas.rsvp), engagement.submitRsvp);
router.get('/events/:id/rsvps', engagement.listRsvps);
router.patch('/events/:id/attendance', validate(schemas.attendance), engagement.markAttendance);
router.get('/admin/rsvps', engagement.listRsvps);

module.exports = router;
