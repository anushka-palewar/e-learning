const { v4: uuidv4 } = require('uuid');
const { client } = require('../config/cassandra');
const { logActivity } = require('../services/activityLogger');

exports.getQuizzesByCourse = async (req, res) => {
  try {
    const result = await client.execute(
      'SELECT * FROM quizzes_by_course WHERE course_id = ?',
      [req.params.course_id], { prepare: true }
    );
    // Parse JSON questions field
    const quizzes = result.rows.map(q => ({
      ...q,
      questions: JSON.parse(q.questions || '[]'),
    }));
    res.json({ quizzes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get quizzes' });
  }
};

exports.createQuiz = async (req, res) => {
  try {
    const { course_id } = req.params;
    const { title, questions, pass_score = 70 } = req.body;
    const quizId = uuidv4();

    await client.execute(
      `INSERT INTO quizzes_by_course (course_id, quiz_id, title, questions, pass_score, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [course_id, quizId, title, JSON.stringify(questions), pass_score, new Date()],
      { prepare: true }
    );
    res.status(201).json({ quiz_id: quizId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create quiz' });
  }
};

exports.submitQuiz = async (req, res) => {
  try {
    const { quiz_id, course_id, answers } = req.body;
    const userId = req.user.user_id;

    // Fetch quiz for scoring
    const quizRes = await client.execute(
      'SELECT * FROM quizzes_by_course WHERE course_id = ? AND quiz_id = ?',
      [course_id, quiz_id], { prepare: true }
    );
    if (!quizRes.rows.length) return res.status(404).json({ error: 'Quiz not found' });

    const quiz = quizRes.rows[0];
    const questions = JSON.parse(quiz.questions || '[]');

    // Score calculation
    let correct = 0;
    questions.forEach((q, i) => {
      if (answers[i] !== undefined && answers[i] === q.answer) correct++;
    });
    const score = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const passed = score >= (quiz.pass_score || 70);

    await client.execute(
      `INSERT INTO quiz_attempts_by_user
         (user_id, attempted_at, quiz_id, course_id, score, passed, answers)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, new Date(), quiz_id, course_id, score, passed, JSON.stringify(answers)],
      { prepare: true }
    );

    if (passed) {
      const [lessonsRes, progressRes, enrollRes] = await Promise.all([
        client.execute(
          'SELECT lesson_id FROM lessons_by_course WHERE course_id = ?',
          [course_id], { prepare: true }
        ),
        client.execute(
          'SELECT completed FROM progress_by_user_course WHERE user_id = ? AND course_id = ?',
          [userId, course_id], { prepare: true }
        ),
        client.execute(
          'SELECT * FROM enrollments_by_user WHERE user_id = ? LIMIT 50',
          [userId], { prepare: true }
        ),
      ]);

      const totalLessons = lessonsRes.rows.length;
      const completedLessons = progressRes.rows.filter(r => r.completed).length;
      const courseFinishedByLessons = totalLessons === 0 || completedLessons >= totalLessons;
      const enrollment = enrollRes.rows.find(r => r.course_id?.toString() === course_id.toString());

      if (courseFinishedByLessons && enrollment && !enrollment.completed) {
        await client.execute(
          `INSERT INTO enrollments_by_user
             (user_id, enrolled_at, course_id, course_title, instructor_name, thumbnail_url, category, progress, completed)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [userId, enrollment.enrolled_at, course_id,
           enrollment.course_title, enrollment.instructor_name,
           enrollment.thumbnail_url, enrollment.category,
           100.0, true],
          { prepare: true }
        );
        client.execute(
          'UPDATE course_analytics SET completion_count = completion_count + 1 WHERE course_id = ?',
          [course_id], { prepare: true }
        ).catch(() => {});
      }
    }

    await logActivity(userId, 'QUIZ', { quiz_id, score, passed });
    res.json({ score, passed, correct, total: questions.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Quiz submission failed' });
  }
};

exports.getMyAttempts = async (req, res) => {
  try {
    const result = await client.execute(
      'SELECT * FROM quiz_attempts_by_user WHERE user_id = ? LIMIT 20',
      [req.user.user_id], { prepare: true }
    );
    res.json({ attempts: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get attempts' });
  }
};
