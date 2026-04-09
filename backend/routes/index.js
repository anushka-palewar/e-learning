const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { activityMiddleware } = require('../services/activityLogger');

const auth     = require('../controllers/authController');
const courses  = require('../controllers/courseController');
const enroll   = require('../controllers/enrollmentController');
const lessons  = require('../controllers/lessonController');
const quizzes  = require('../controllers/quizController');
const reviews  = require('../controllers/reviewController');
const analytics = require('../controllers/analyticsController');

// ── Auth ──────────────────────────────────────────────────────
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/profile', authenticate, auth.getProfile);
router.put('/auth/profile', authenticate, auth.updateProfile);

// ── Courses ───────────────────────────────────────────────────
router.get('/courses', courses.listCourses);
router.get('/courses/search', courses.searchCourses);
router.get('/courses/:id', courses.getCourse);
router.post('/courses', authenticate, authorize('instructor', 'admin'), courses.createCourse);
router.put('/courses/:id', authenticate, authorize('instructor', 'admin'), courses.updateCourse);
router.delete('/courses/:id', authenticate, authorize('instructor', 'admin'), courses.deleteCourse);
router.get('/instructor/courses', authenticate, authorize('instructor', 'admin'), courses.getInstructorCourses);
router.get('/instructor/courses/:instructorId', courses.getInstructorCourses);
router.get('/courses/:id/analytics', authenticate, authorize('instructor', 'admin'), courses.getCourseAnalytics);

// ── Enrollments ───────────────────────────────────────────────
router.post('/enroll', authenticate, authorize('student', 'admin'), enroll.enroll);
router.get('/my/enrollments', authenticate, enroll.getMyEnrollments);
router.get('/enroll/check/:course_id', authenticate, enroll.checkEnrollment);
router.get('/recommendations', authenticate, enroll.getRecommendations);

// ── Lessons ───────────────────────────────────────────────────
router.get('/courses/:course_id/lessons', lessons.getLessons);
router.post('/courses/:course_id/lessons', authenticate, authorize('instructor', 'admin'), lessons.createLesson);
router.put('/courses/:course_id/lessons/:lesson_order', authenticate, authorize('instructor', 'admin'), lessons.updateLesson);
router.delete('/courses/:course_id/lessons/:lesson_order', authenticate, authorize('instructor', 'admin'), lessons.deleteLesson);

// ── Progress ──────────────────────────────────────────────────
router.get('/courses/:course_id/progress', authenticate, lessons.getProgress);
router.post('/courses/:course_id/progress', authenticate, lessons.updateProgress);

// ── Quizzes ───────────────────────────────────────────────────
router.get('/courses/:course_id/quizzes', authenticate, quizzes.getQuizzesByCourse);
router.post('/courses/:course_id/quizzes', authenticate, authorize('instructor', 'admin'), quizzes.createQuiz);
router.post('/quizzes/submit', authenticate, quizzes.submitQuiz);
router.get('/my/quiz-attempts', authenticate, quizzes.getMyAttempts);

// ── Reviews ───────────────────────────────────────────────────
router.get('/courses/:course_id/reviews', reviews.getReviews);
router.post('/courses/:course_id/reviews', authenticate, reviews.addReview);

// ── Analytics ─────────────────────────────────────────────────
router.get('/my/activity', authenticate, analytics.getActivityLog);
router.get('/admin/stats', authenticate, authorize('admin'), analytics.getPlatformStats);

module.exports = router;
