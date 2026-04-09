const { client } = require('../config/cassandra');

exports.getReviews = async (req, res) => {
  try {
    const result = await client.execute(
      'SELECT * FROM reviews_by_course WHERE course_id = ? LIMIT 20',
      [req.params.course_id], { prepare: true }
    );
    res.json({ reviews: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get reviews' });
  }
};

exports.addReview = async (req, res) => {
  try {
    const { course_id } = req.params;
    const { rating, comment } = req.body;
    const user = req.user;

    if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1-5' });

    await client.execute(
      `INSERT INTO reviews_by_course (course_id, created_at, user_id, username, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [course_id, new Date(), user.user_id, user.username, parseInt(rating), comment],
      { prepare: true }
    );

    // Update average rating on course
    const allReviews = await client.execute(
      'SELECT rating FROM reviews_by_course WHERE course_id = ?',
      [course_id], { prepare: true }
    );
    const avg = allReviews.rows.reduce((s, r) => s + (r.rating || 0), 0) / (allReviews.rows.length || 1);
    await client.execute(
      'UPDATE courses_by_id SET rating = ? WHERE course_id = ?',
      [parseFloat(avg.toFixed(1)), course_id], { prepare: true }
    );

    res.status(201).json({ message: 'Review added' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add review' });
  }
};
