const { client } = require('../config/cassandra');
const { logActivity } = require('../services/activityLogger');

exports.enroll = async (req, res) => {
  try {
    const { course_id } = req.body;
    const userId = req.user.user_id;
    const now = new Date();

    // Check if already enrolled
    const existingRes = await client.execute(
      'SELECT course_id FROM enrollments_by_user WHERE user_id = ? AND course_id = ?',
      [userId, course_id], { prepare: true }
    );
    if (existingRes.rows.length > 0) {
      return res.status(400).json({ error: 'Already enrolled in this course' });
    }

    // Fetch course details for denormalization
    const courseRes = await client.execute(
      'SELECT * FROM courses_by_id WHERE course_id = ?',
      [course_id], { prepare: true }
    );
    if (!courseRes.rows.length) return res.status(404).json({ error: 'Course not found' });
    const course = courseRes.rows[0];

    // Write to both enrollment tables (denormalized)
    await Promise.all([
      client.execute(
        `INSERT INTO enrollments_by_user
           (user_id, enrolled_at, course_id, course_title, instructor_name, thumbnail_url, category, progress, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, now, course_id, course.title, course.instructor_name,
          course.thumbnail_url, course.category, 0.0, false],
        { prepare: true }
      ),
      client.execute(
        `INSERT INTO enrollments_by_course (course_id, enrolled_at, user_id, username)
         VALUES (?, ?, ?, ?)`,
        [course_id, now, userId, req.user.username],
        { prepare: true }
      ),
      // Update student count (eventual consistency)
      client.execute(
        'UPDATE course_analytics SET enroll_count = enroll_count + 1 WHERE course_id = ?',
        [course_id], { prepare: true }
      ),
    ]);

    // Update total_students in courses_by_id (INT column, not counter)
    const currentTotal = course.total_students || 0;
    await client.execute(
      'UPDATE courses_by_id SET total_students = ? WHERE course_id = ?',
      [currentTotal + 1, course_id],
      { prepare: true }
    );

    await logActivity(userId, 'ENROLL', { course_id, course_title: course.title });
    res.status(201).json({ message: 'Enrolled successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Enrollment failed' });
  }
};

exports.getMyEnrollments = async (req, res) => {
  try {
    const result = await client.execute(
      'SELECT * FROM enrollments_by_user WHERE user_id = ? LIMIT 50',
      [req.user.user_id], { prepare: true }
    );
    res.json({ enrollments: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get enrollments' });
  }
};

exports.checkEnrollment = async (req, res) => {
  try {
    const { course_id } = req.params;
    const result = await client.execute(
      'SELECT course_id, enrolled_at, progress FROM enrollments_by_user WHERE user_id = ? LIMIT 100',
      [req.user.user_id], { prepare: true }
    );
    const enrollment = result.rows.find(r => r.course_id?.toString() === course_id);
    res.json({ enrolled: !!enrollment, enrollment: enrollment || null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check enrollment' });
  }
};

// Recommendations: suggest courses in same categories as enrolled
exports.getRecommendations = async (req, res) => {
  try {
    const enrollRes = await client.execute(
      'SELECT category FROM enrollments_by_user WHERE user_id = ? LIMIT 10',
      [req.user.user_id], { prepare: true }
    );

    const categories = [...new Set(enrollRes.rows.map(r => r.category).filter(Boolean))];
    if (!categories.length) {
      // Fallback: return top-rated from any category
      const fallback = await client.execute(
        'SELECT * FROM courses_by_id WHERE is_published = true LIMIT 6 ALLOW FILTERING',
        [], { prepare: true }
      );
      return res.json({ recommendations: fallback.rows });
    }

    // Fetch top courses from enrolled categories (not already enrolled)
    const enrolledIds = new Set(enrollRes.rows.map(r => r.course_id?.toString()));
    const recs = [];
    for (const cat of categories.slice(0, 2)) {
      const catRes = await client.execute(
        'SELECT * FROM courses_by_category WHERE category = ? LIMIT 5',
        [cat], { prepare: true }
      );
      recs.push(...catRes.rows.filter(c => c.is_published && !enrolledIds.has(c.course_id?.toString())));
    }
    res.json({ recommendations: recs.slice(0, 6) });
  } catch (err) {
    res.status(500).json({ error: 'Recommendations failed' });
  }
};
