const { v4: uuidv4 } = require('uuid');
const { client } = require('../config/cassandra');
const { logActivity } = require('../services/activityLogger');

// ── List courses (paginated) ─────────────────────────────────
exports.listCourses = async (req, res) => {
  try {
    const { category, page_size = 12, page_state } = req.query;
    let query, params;

    if (category) {
      // Category is the partition key; filter by is_published in application code.
      query = 'SELECT * FROM courses_by_category WHERE category = ? LIMIT ?';
      params = [category, parseInt(page_size)];
    } else {
      // Full scan with pagination (production would use search index)
      query = 'SELECT * FROM courses_by_id WHERE is_published = true LIMIT ? ALLOW FILTERING';
      params = [parseInt(page_size)];
    }

    const options = { prepare: true, fetchSize: parseInt(page_size) };
    if (page_state) options.pageState = Buffer.from(page_state, 'base64');

    const result = await client.execute(query, params, options);
    const rows = category ? result.rows.filter(c => c.is_published) : result.rows;
    res.json({
      courses: rows,
      page_state: result.pageState ? result.pageState.toString('base64') : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list courses' });
  }
};

// ── Search courses ───────────────────────────────────────────
exports.searchCourses = async (req, res) => {
  try {
    const { q = '' } = req.query;
    const searchKey = q.trim().toLowerCase().split(' ')[0];
    if (!searchKey) return res.json({ courses: [] });

    const result = await client.execute(
      'SELECT * FROM course_search WHERE search_key = ? LIMIT 20',
      [searchKey],
      { prepare: true }
    );

    await logActivity(req.user?.user_id, 'SEARCH', { query: q });
    res.json({ courses: result.rows.filter(c => c.is_published) });
  } catch (err) {
    res.status(500).json({ error: 'Search failed' });
  }
};

// ── Get single course ────────────────────────────────────────
exports.getCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await client.execute(
      'SELECT * FROM courses_by_id WHERE course_id = ?',
      [id],
      { prepare: true }
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Course not found' });

    // Increment view counter (eventually consistent)
    client.execute(
      'UPDATE course_analytics SET view_count = view_count + 1 WHERE course_id = ?',
      [id], { prepare: true }
    ).catch(() => {});

    await logActivity(req.user?.user_id, 'VIEW_COURSE', { course_id: id });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get course' });
  }
};

// ── Create course (instructor/admin) ─────────────────────────
exports.createCourse = async (req, res) => {
  try {
    const { title, description, category, price, level, tags = [], thumbnail_url } = req.body;
    const courseId = uuidv4();
    const now = new Date();
    const instructorId = req.user.user_id;
    const instructorName = req.user.full_name;

    const tagSet = tags.map(t => t.toLowerCase());

    const baseParams = [
      courseId, instructorId, title, description, category,
      thumbnail_url || `https://picsum.photos/seed/${courseId.slice(0,8)}/640/360`,
      parseFloat(price) || 0, level, tagSet, 0.0, 0, 0, false, instructorName,
    ];

    // Write to multiple tables (denormalization pattern)
    await Promise.all([
      client.execute(
        `INSERT INTO courses_by_id
           (course_id, instructor_id, title, description, category, thumbnail_url,
            price, level, tags, rating, total_students, total_lessons, is_published, instructor_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...baseParams, now, now],
        { prepare: true }
      ),
      client.execute(
        `INSERT INTO courses_by_instructor
           (instructor_id, created_at, course_id, title, description, category, thumbnail_url,
            price, level, tags, rating, total_students, total_lessons, is_published, instructor_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [instructorId, now, courseId, title, description, category,
         thumbnail_url, parseFloat(price) || 0, level, tagSet, 0.0, 0, 0, false, instructorName],
        { prepare: true }
      ),
      client.execute(
        `INSERT INTO course_search (search_key, course_id, title, category, level, rating, instructor_name, thumbnail_url, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [title.split(' ')[0].toLowerCase(), courseId, title, category, level, 0.0, instructorName, thumbnail_url, false],
        { prepare: true }
      ),
    ]);

    res.status(201).json({ course_id: courseId, message: 'Course created' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create course' });
  }
};

// ── Update course ────────────────────────────────────────────
exports.updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, price, level, is_published, thumbnail_url } = req.body;

    const existing = await client.execute(
      'SELECT * FROM courses_by_id WHERE course_id = ?', [id], { prepare: true }
    );
    if (!existing.rows.length) return res.status(404).json({ error: 'Course not found' });

    const course = existing.rows[0];
    if (course.instructor_id.toString() !== req.user.user_id.toString() && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Not authorized' });

    await client.execute(
      `UPDATE courses_by_id
       SET title = ?, description = ?, price = ?, level = ?, is_published = ?, thumbnail_url = ?, updated_at = ?
       WHERE course_id = ?`,
      [title ?? course.title, description ?? course.description,
       price ?? course.price, level ?? course.level,
       is_published ?? course.is_published, thumbnail_url ?? course.thumbnail_url,
       new Date(), id],
      { prepare: true }
    );

    res.json({ message: 'Course updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
};

// ── Delete course ────────────────────────────────────────────
exports.deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await client.execute(
      'SELECT instructor_id FROM courses_by_id WHERE course_id = ?', [id], { prepare: true }
    );
    if (!existing.rows.length) return res.status(404).json({ error: 'Not found' });
    const course = existing.rows[0];

    if (course.instructor_id.toString() !== req.user.user_id.toString() && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Not authorized' });

    await client.execute('DELETE FROM courses_by_id WHERE course_id = ?', [id], { prepare: true });
    res.json({ message: 'Course deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
};

// ── Instructor's own courses ──────────────────────────────────
exports.getInstructorCourses = async (req, res) => {
  try {
    const instructorId = req.params.instructorId || req.user.user_id;
    const result = await client.execute(
      'SELECT * FROM courses_by_instructor WHERE instructor_id = ? LIMIT 50',
      [instructorId],
      { prepare: true }
    );
    res.json({ courses: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch instructor courses' });
  }
};

// ── Analytics for a course ───────────────────────────────────
exports.getCourseAnalytics = async (req, res) => {
  try {
    const { id } = req.params;
    const [analytics, enrollments] = await Promise.all([
      client.execute('SELECT * FROM course_analytics WHERE course_id = ?', [id], { prepare: true }),
      client.execute('SELECT COUNT(*) FROM enrollments_by_course WHERE course_id = ?', [id], { prepare: true }),
    ]);
    res.json({
      analytics: analytics.rows[0] || {},
      total_enrolled: enrollments.rows[0]?.count || 0,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get analytics' });
  }
};
