const { z } = require('zod');

// Shared primitives
const id = z.union([
  z.number().int().positive(),
  z.string().regex(/^\d+$/, 'Must be a positive id'),
]);

const email = z
  .string()
  .trim()
  .min(3)
  .max(255)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address');

const password = z.string().min(8, 'Password must be at least 8 characters').max(128);
const dateLike = z
  .string()
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Must be a valid date');
const nullableDateLike = dateLike.nullish();

const employmentStatus = z.enum([
  'employed',
  'self_employed',
  'unemployed',
  'further_study',
]);
const educationLevel = z.enum([
  'certificate',
  'diploma',
  'bachelors',
  'masters',
  'doctorate',
  'short_course',
]);
const profileStatus = z.enum(['pending', 'verified', 'rejected']);
const postStatus = z.enum(['draft', 'scheduled', 'published']);
const surveyStatus = z.enum(['draft', 'open', 'closed']);
const questionType = z.enum(['single_choice', 'multiple_choice', 'text', 'rating']);

// Auth
const register = z.object({
  email,
  password,
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  college: z.string().max(150).nullish(),
});

const login = z.object({
  email,
  password: z.string().min(1).max(128),
});

// Alumni profile
const profileUpdate = z.object({
  first_name: z.string().trim().min(1).max(100).optional(),
  last_name: z.string().trim().min(1).max(100).optional(),
  middle_name: z.string().max(100).nullish(),
  graduation_year: z.number().int().min(1900).max(2100).nullish(),
  program: z.string().max(150).nullish(),
  college: z.string().max(150).nullish(),
  employment_status: employmentStatus.nullish(),
  phone: z.string().max(30).nullish(),
  address: z.string().max(2000).nullish(),
  bio: z.string().max(5000).nullish(),
  photo_url: z.string().max(500).nullish(),
});

// Employment history
const employmentCreate = z.object({
  company: z.string().trim().min(1).max(150),
  position: z.string().trim().min(1).max(150),
  industry: z.string().max(100).nullish(),
  start_date: nullableDateLike,
  end_date: nullableDateLike,
  is_current: z.boolean().optional(),
});

const employmentUpdate = z.object({
  company: z.string().trim().min(1).max(150).optional(),
  position: z.string().trim().min(1).max(150).optional(),
  industry: z.string().max(100).nullish(),
  start_date: nullableDateLike,
  end_date: nullableDateLike,
  is_current: z.boolean().optional(),
});

// Education history
const educationCreate = z.object({
  institution_id: z.number().int().positive().nullish(),
  institution: z.string().max(150).nullish(),
  level: educationLevel.nullish(),
  degree: z.string().max(150).nullish(),
  year: z.number().int().min(1900).max(2100).nullish(),
});

const educationUpdate = educationCreate;

// Posts
const postCreate = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(20000),
  type: z.enum(['news', 'update']).optional(),
  category: z.string().max(50).nullish(),
  image_url: z.string().max(500).nullish(),
  featured: z.boolean().optional(),
  status: postStatus.optional(),
  scheduled_at: nullableDateLike,
});

const postUpdate = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().trim().min(1).max(20000).optional(),
  type: z.enum(['news', 'update']).optional(),
  category: z.string().max(50).nullish(),
  image_url: z.string().max(500).nullish(),
  featured: z.boolean().optional(),
  status: postStatus.optional(),
  scheduled_at: nullableDateLike,
});

// Events
const targetBatch = z
  .union([z.number().int(), z.string().regex(/^\d+$/)])
  .nullish();
const timeLike = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Must be a time like HH:MM')
  .nullish();
const eventStatus = z.enum(['draft', 'published']);

const eventCreate = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).nullish(),
  location: z.string().max(200).nullish(),
  event_date: dateLike,
  start_time: timeLike,
  end_time: timeLike,
  rsvp_deadline: nullableDateLike,
  category: z.string().max(50).nullish(),
  organizer: z.string().max(150).nullish(),
  agenda: z.array(z.string()).nullish(),
  image_url: z.string().max(500).nullish(),
  target_college: z.string().max(150).nullish(),
  target_batch: targetBatch,
  status: eventStatus.optional(),
});

const eventUpdate = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).nullish(),
  location: z.string().max(200).nullish(),
  event_date: dateLike.optional(),
  start_time: timeLike,
  end_time: timeLike,
  rsvp_deadline: nullableDateLike,
  category: z.string().max(50).nullish(),
  organizer: z.string().max(150).nullish(),
  agenda: z.array(z.string()).nullish(),
  image_url: z.string().max(500).nullish(),
  target_college: z.string().max(150).nullish(),
  target_batch: targetBatch,
  status: eventStatus.optional(),
});

const rsvp = z.object({
  response: z.enum(['going', 'maybe', 'declined']),
});

const attendance = z.object({
  profile_id: id,
  attended: z.boolean(),
});

// Institutions and achievements
const institutionCreate = z.object({
  name: z.string().trim().min(1).max(200),
  country: z.string().max(80).nullish(),
});

const achievementCreate = z.object({
  profile_id: id,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullish(),
  achievement_date: nullableDateLike,
  image_url: z.string().max(500).nullish(),
  is_featured: z.boolean().optional(),
});

const achievementFeature = z.object({
  is_featured: z.boolean(),
});

// Surveys and census
const surveyQuestion = z.object({
  question_text: z.string().trim().min(1),
  question_type: questionType,
  options: z.array(z.string().trim().min(1)).nullish(),
  is_required: z.boolean().optional(),
});

const surveyCreate = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).nullish(),
  status: surveyStatus.optional(),
  opens_at: nullableDateLike,
  closes_at: nullableDateLike,
  questions: z.array(surveyQuestion).max(100).optional(),
});

const surveyAnswers = z.object({
  answers: z.record(z.string(), z.unknown()),
});

const census = z.object({
  email,
  first_name: z.string().max(100).optional(),
  last_name: z.string().max(100).optional(),
  middle_name: z.string().max(100).optional(),
  college: z.string().max(150).optional(),
  department: z.string().max(150).optional(),
  graduation_year: z
    .union([z.number().int(), z.string().regex(/^\d{4}$/)])
    .optional(),
  course_completed: z.string().max(150).optional(),
  degree: z.string().max(150).optional(),
  contact_number: z.string().max(30).optional(),
  current_location: z.string().max(200).optional(),
  employment_status: z.string().max(20).optional(),
  occupation: z.string().max(150).optional(),
  company: z.string().max(150).optional(),
  feedback: z.string().max(2000).optional(),
  full_name: z.string().max(200).optional(),
});

const censusReview = z.object({
  action: z.enum(['apply', 'reject']),
  note: z.string().max(500).optional(),
});

// Admin operations
const setStatus = z.object({
  status: profileStatus,
  reason: z.string().max(500).optional(),
});

const bulkVerify = z.object({
  ids: z.array(id).min(1).max(200),
});

const deleteRecord = z.object({
});

const accountAccess = z.object({
  active: z.boolean(),
});

module.exports = {
  register,
  login,
  profileUpdate,
  employmentCreate,
  employmentUpdate,
  educationCreate,
  educationUpdate,
  postCreate,
  postUpdate,
  eventCreate,
  eventUpdate,
  rsvp,
  attendance,
  institutionCreate,
  achievementCreate,
  achievementFeature,
  surveyCreate,
  surveyAnswers,
  census,
  censusReview,
  setStatus,
  bulkVerify,
  deleteRecord,
  accountAccess,
};
