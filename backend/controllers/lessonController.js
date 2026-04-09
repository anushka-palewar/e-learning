const { v4: uuidv4 } = require('uuid');
const { client } = require('../config/cassandra');
const { logActivity } = require('../services/activityLogger');

// ── Lessons ───────────────────────────────────────────────────
exports.getLessons = async (req, res) => {
  try {
    const { course_id } = req.params;
    const result = await client.execute(
      'SELECT * FROM lessons_by_course WHERE course_id = ?',
      [course_id], { prepare: true }
    );
    res.json({ lessons: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get lessons' });
  }
};

exports.createLesson = async (req, res) => {
  try {
    const { course_id } = req.params;
    const { title, description, video_url, duration_secs, is_preview = false, lesson_order, resources = [] } = req.body;

    const lessonId = uuidv4();
    await client.execute(
      `INSERT INTO lessons_by_course
         (course_id, lesson_order, lesson_id, title, description, video_url, duration_secs, is_preview, resources, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [course_id, lesson_order, lessonId, title, description, video_url,
       duration_secs, is_preview, resources, new Date()],
      { prepare: true }
    );

    // Update lesson count on course
    const courseRes = await client.execute(
      'SELECT total_lessons FROM courses_by_id WHERE course_id = ?', [course_id], { prepare: true }
    );
    if (courseRes.rows.length) {
      const total = (courseRes.rows[0].total_lessons || 0) + 1;
      await client.execute(
        'UPDATE courses_by_id SET total_lessons = ? WHERE course_id = ?',
        [total, course_id], { prepare: true }
      );
    }

    res.status(201).json({ lesson_id: lessonId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create lesson' });
  }
};

exports.updateLesson = async (req, res) => {
  try {
    const { course_id, lesson_order } = req.params;
    const { title, description, video_url, duration_secs } = req.body;

    // Cassandra UPDATE uses same PK
    await client.execute(
      `UPDATE lessons_by_course
       SET title = ?, description = ?, video_url = ?, duration_secs = ?
       WHERE course_id = ? AND lesson_order = ?`,
      [title, description, video_url, duration_secs, course_id, parseInt(lesson_order)],
      { prepare: true }
    );
    res.json({ message: 'Lesson updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lesson' });
  }
};

exports.deleteLesson = async (req, res) => {
  try {
    const { course_id, lesson_order } = req.params;
    await client.execute(
      'DELETE FROM lessons_by_course WHERE course_id = ? AND lesson_order = ?',
      [course_id, parseInt(lesson_order)], { prepare: true }
    );
    res.json({ message: 'Lesson deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
};

// ── Progress Tracking ─────────────────────────────────────────
exports.getProgress = async (req, res) => {
  try {
    const { course_id } = req.params;
    const userId = req.user.user_id;

    const [progressRes, lessonsRes] = await Promise.all([
      client.execute(
        'SELECT * FROM progress_by_user_course WHERE user_id = ? AND course_id = ?',
        [userId, course_id], { prepare: true }
      ),
      client.execute(
        'SELECT lesson_id FROM lessons_by_course WHERE course_id = ?',
        [course_id], { prepare: true }
      ),
    ]);

    const completedLessons = progressRes.rows.filter(r => r.completed).length;
    const totalLessons = lessonsRes.rows.length || 1;
    const percentage = parseFloat(((completedLessons / totalLessons) * 100).toFixed(1));

    res.json({
      progress: progressRes.rows,
      completed_lessons: completedLessons,
      total_lessons: totalLessons,
      percentage,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get progress' });
  }
};

exports.updateProgress = async (req, res) => {
  try {
    const { course_id } = req.params;
    const { lesson_id, watched_secs, completed } = req.body;
    const userId = req.user.user_id;
    const now = new Date();

    await client.execute(
      `INSERT INTO progress_by_user_course
         (user_id, course_id, lesson_id, watched_secs, completed, last_watched_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, course_id, lesson_id, watched_secs, completed, now],
      { prepare: true }
    );

    // Recalculate overall course progress and update enrollment row
    const [progressRes, lessonsRes] = await Promise.all([
      client.execute(
        'SELECT completed FROM progress_by_user_course WHERE user_id = ? AND course_id = ?',
        [userId, course_id], { prepare: true }
      ),
      client.execute(
        'SELECT lesson_id FROM lessons_by_course WHERE course_id = ?',
        [course_id], { prepare: true }
      ),
    ]);

    const completedCount = progressRes.rows.filter(r => r.completed).length;
    const total = lessonsRes.rows.length || 1;
    const progress = parseFloat(((completedCount / total) * 100).toFixed(1));

    // Update enrollment progress (denormalized)
    const enrollRes = await client.execute(
      'SELECT enrolled_at FROM enrollments_by_user WHERE user_id = ? LIMIT 50',
      [userId], { prepare: true }
    );
    const enrollment = enrollRes.rows.find(r => r.course_id?.toString() === course_id.toString());
    if (enrollment) {
      await client.execute(
        `INSERT INTO enrollments_by_user
           (user_id, enrolled_at, course_id, course_title, instructor_name, thumbnail_url, category, progress, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, enrollment.enrolled_at, course_id,
         enrollment.course_title, enrollment.instructor_name,
         enrollment.thumbnail_url, enrollment.category,
         progress, progress >= 100],
        { prepare: true }
      );
    }

    if (completed) {
      client.execute(
        'UPDATE course_analytics SET completion_count = completion_count + 1 WHERE course_id = ?',
        [course_id], { prepare: true }
      ).catch(() => {});
    }

    await logActivity(userId, 'WATCH', { course_id, lesson_id, completed });
    res.json({ message: 'Progress updated', progress });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update progress' });
  }
};
