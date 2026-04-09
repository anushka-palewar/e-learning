const { client } = require('../config/cassandra');

exports.getActivityLog = async (req, res) => {
  try {
    const { date } = req.query;
    const bucket = date || new Date().toISOString().split('T')[0];
    const userId = req.user.user_id;

    const result = await client.execute(
      'SELECT * FROM activity_log WHERE user_id = ? AND bucket = ? LIMIT 50',
      [userId, bucket], { prepare: true }
    );
    res.json({ activities: result.rows, bucket });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get activity log' });
  }
};

// Admin: get all analytics
exports.getPlatformStats = async (req, res) => {
  try {
    const [usersRes, coursesRes, enrollRes, coursesForRevenue] = await Promise.all([
      client.execute('SELECT COUNT(*) FROM users_by_id', [], { prepare: true }),
      client.execute('SELECT COUNT(*) FROM courses_by_id WHERE is_published = true ALLOW FILTERING', [], { prepare: true }),
      client.execute('SELECT COUNT(*) FROM enrollments_by_course', [], { prepare: true }),
      client.execute('SELECT price, total_students FROM courses_by_id WHERE is_published = true ALLOW FILTERING', [], { prepare: true }),
    ]);

    const totalRevenue = coursesForRevenue.rows.reduce((sum, course) => {
      return sum + (parseFloat(course.price) * parseInt(course.total_students));
    }, 0);

    res.json({
      stats: {
        totalUsers: usersRes.rows[0]?.count?.toString() || '0',
        totalCourses: coursesRes.rows[0]?.count?.toString() || '0',
        totalEnrollments: enrollRes.rows[0]?.count?.toString() || '0',
        totalRevenue: totalRevenue.toString(),
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
};
