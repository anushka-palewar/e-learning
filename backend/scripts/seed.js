const { client, connect, types } = require('../config/cassandra');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const { Uuid, TimeUuid } = types;

// ── Helpers ──────────────────────────────────────────────────
const now = () => new Date();
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

const CATEGORIES = ['Web Development', 'Data Science', 'Mobile Dev', 'DevOps', 'Design', 'Cybersecurity'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];

// ── Sample Data ───────────────────────────────────────────────
const users = [
  { id: uuidv4(), email: 'admin@elearn.com', username: 'admin', user_role: 'admin', full_name: 'Admin User' },
  { id: uuidv4(), email: 'alice@instructor.com', username: 'alice_dev', user_role: 'instructor', full_name: 'Alice Johnson' },
  { id: uuidv4(), email: 'bob@instructor.com', username: 'bob_data', user_role: 'instructor', full_name: 'Bob Smith' },
  { id: uuidv4(), email: 'charlie@student.com', username: 'charlie99', user_role: 'student', full_name: 'Charlie Brown' },
  { id: uuidv4(), email: 'diana@student.com', username: 'diana_learns', user_role: 'student', full_name: 'Diana Prince' },
  { id: uuidv4(), email: 'eve@student.com', username: 'eve_codes', user_role: 'student', full_name: 'Eve Wilson' },
];

const courseTemplates = [
  { title: 'Full-Stack React & Node.js', category: 'Web Development', level: 'intermediate', instructor_idx: 1 },
  { title: 'Machine Learning with Python', category: 'Data Science', level: 'advanced', instructor_idx: 2 },
  { title: 'React Native Mobile Apps', category: 'Mobile Dev', level: 'beginner', instructor_idx: 1 },
  { title: 'Docker & Kubernetes Mastery', category: 'DevOps', level: 'advanced', instructor_idx: 2 },
  { title: 'UI/UX Design Fundamentals', category: 'Design', level: 'beginner', instructor_idx: 1 },
  { title: 'Ethical Hacking & Pentesting', category: 'Cybersecurity', level: 'intermediate', instructor_idx: 2 },
];

async function seed() {
  await connect();
  console.log('[Seed] Starting data ingestion...');

  const password = await bcrypt.hash('password123', 10);

  // ── Insert users ────────────────────────────────────────────
  for (const u of users) {
    await client.execute(
      `INSERT INTO users_by_id
         (user_id, email, username, password, "user_role", full_name, avatar_url, bio, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        u.id, u.email, u.username, password, u.user_role, u.full_name,
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`,
        `${u.full_name} is an experienced ${u.user_role} on ELearn.`,
        daysAgo(60), now(),
      ],
      { prepare: true }
    );
    console.log(`[Seed] User: ${u.email}`);
  }

  // ── Insert courses + lessons ────────────────────────────────
  const courses = [];
  for (const [i, tmpl] of courseTemplates.entries()) {
    const instructor = users[tmpl.instructor_idx];
    const courseId = uuidv4();
    const created = daysAgo(50 - i * 5);
    const rating = parseFloat((3.5 + Math.random() * 1.5).toFixed(1));
    const students = Math.floor(Math.random() * 2000) + 100;

    const courseData = {
      course_id: courseId,
      instructor_id: instructor.id,
      title: tmpl.title,
      description: `Comprehensive ${tmpl.level}-level course on ${tmpl.title}. Learn industry best practices.`,
      category: tmpl.category,
      thumbnail_url: `https://picsum.photos/seed/${courseId.slice(0, 8)}/640/360`,
      price: parseFloat((9.99 + i * 10).toFixed(2)),
      level: tmpl.level,
      tags: [tmpl.category.toLowerCase(), tmpl.level, 'online'],
      rating,
      total_students: students,
      total_lessons: 12,
      is_published: true,
      instructor_name: instructor.full_name,
      created_at: created,
    };
    courses.push(courseData);

    // courses_by_instructor
    await client.execute(
      `INSERT INTO courses_by_instructor
         (instructor_id, created_at, course_id, title, description, category, thumbnail_url,
          price, level, tags, rating, total_students, total_lessons, is_published, instructor_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [instructor.id, created, courseId, courseData.title, courseData.description,
       courseData.category, courseData.thumbnail_url, courseData.price, courseData.level,
       courseData.tags, rating, students, 12, true, instructor.full_name],
      { prepare: true }
    );

    // courses_by_id
    await client.execute(
      `INSERT INTO courses_by_id
         (course_id, instructor_id, title, description, category, thumbnail_url,
          price, level, tags, rating, total_students, total_lessons, is_published, instructor_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [courseId, instructor.id, courseData.title, courseData.description,
       courseData.category, courseData.thumbnail_url, courseData.price, courseData.level,
       courseData.tags, rating, students, 12, true, instructor.full_name, created, now()],
      { prepare: true }
    );

    // courses_by_category
    await client.execute(
      `INSERT INTO courses_by_category
         (category, rating, course_id, title, instructor_name, thumbnail_url, price, level, total_students, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [courseData.category, rating, courseId, courseData.title, instructor.full_name,
       courseData.thumbnail_url, courseData.price, courseData.level, students, true],
      { prepare: true }
    );

    // course_search — index by first word of title
    const searchKey = courseData.title.split(' ')[0].toLowerCase();
    await client.execute(
      `INSERT INTO course_search (search_key, course_id, title, category, level, rating, instructor_name, thumbnail_url, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [searchKey, courseId, courseData.title, courseData.category, courseData.level,
       rating, instructor.full_name, courseData.thumbnail_url, true],
      { prepare: true }
    );

    // ── Lessons ───────────────────────────────────────────────
    for (let l = 1; l <= 12; l++) {
      const lessonId = uuidv4();
      await client.execute(
        `INSERT INTO lessons_by_course
           (course_id, lesson_order, lesson_id, title, description, video_url, duration_secs, is_preview, resources, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [courseId, l, lessonId,
         `Lesson ${l}: ${['Introduction', 'Core Concepts', 'Hands-on', 'Project', 'Advanced', 'Review',
           'Deep Dive', 'Best Practices', 'Testing', 'Deployment', 'Optimization', 'Final Project'][l-1]}`,
         `In-depth lesson ${l} of ${tmpl.title}.`,
         `https://sample-videos.com/video123/mp4/720/big_buck_bunny_720p_${l}mb.mp4`,
         Math.floor(Math.random() * 1800) + 300,
         l === 1,
         [`https://resources.elearn.com/course/${courseId}/lesson${l}/slides.pdf`],
         daysAgo(45 - i * 3)],
        { prepare: true }
      );
    }

    // ── Quiz ──────────────────────────────────────────────────
    const quizId = uuidv4();
    const questions = JSON.stringify([
      { id: 1, q: `What is the main purpose of ${tmpl.title}?`, opts: ['A', 'B', 'C', 'D'], answer: 0 },
      { id: 2, q: 'Which concept is fundamental here?', opts: ['Concept A', 'Concept B', 'Concept C', 'Concept D'], answer: 1 },
      { id: 3, q: 'Best practice for production?', opts: ['Option 1', 'Option 2', 'Option 3', 'Option 4'], answer: 2 },
    ]);
    await client.execute(
      `INSERT INTO quizzes_by_course (course_id, quiz_id, title, questions, pass_score, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [courseId, quizId, `${tmpl.title} Assessment`, questions, 70, daysAgo(40)],
      { prepare: true }
    );

    // ── Reviews ───────────────────────────────────────────────
    const reviewers = users.filter(u => u.user_role === 'student');
    for (const reviewer of reviewers) {
      await client.execute(
        `INSERT INTO reviews_by_course (course_id, created_at, user_id, username, rating, comment)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [courseId, daysAgo(Math.floor(Math.random() * 20)), reviewer.id, reviewer.username,
         Math.floor(Math.random() * 2) + 4,
         `Great course! Really helped me understand ${tmpl.category}.`],
        { prepare: true }
      );
    }

    console.log(`[Seed] Course: ${tmpl.title}`);
  }

  // ── Enrollments + Progress ───────────────────────────────────
  const students = users.filter(u => u.user_role === 'student');
  for (const student of students) {
    const enrolled = courses.slice(0, 3); // each student enrolls in 3 courses
    for (const course of enrolled) {
      const enrolledAt = daysAgo(Math.floor(Math.random() * 30));
      const progress = parseFloat((Math.random() * 100).toFixed(1));

      await client.execute(
        `INSERT INTO enrollments_by_user
           (user_id, enrolled_at, course_id, course_title, instructor_name, thumbnail_url, category, progress, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [student.id, enrolledAt, course.course_id, course.title,
         course.instructor_name, course.thumbnail_url, course.category, progress, progress >= 100],
        { prepare: true }
      );

      await client.execute(
        `INSERT INTO enrollments_by_course (course_id, enrolled_at, user_id, username)
         VALUES (?, ?, ?, ?)`,
        [course.course_id, enrolledAt, student.id, student.username],
        { prepare: true }
      );

      // Progress per lesson
      for (let l = 0; l < Math.floor(progress / 10); l++) {
        await client.execute(
          `INSERT INTO progress_by_user_course (user_id, course_id, lesson_id, watched_secs, completed, last_watched_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [student.id, course.course_id, uuidv4(), Math.floor(Math.random() * 1800) + 60, true, daysAgo(l)],
          { prepare: true }
        );
      }
    }
    console.log(`[Seed] Enrollments for: ${student.email}`);
  }

  // ── Activity log ─────────────────────────────────────────────
  const actions = ['LOGIN', 'ENROLL', 'WATCH', 'SEARCH'];
  for (const user of users) {
    for (let d = 0; d < 5; d++) {
      const bucket = new Date(Date.now() - d * 86400000).toISOString().split('T')[0];
      await client.execute(
        `INSERT INTO activity_log (user_id, bucket, event_time, event_id, action, metadata)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [user.id, bucket, daysAgo(d), uuidv4(),
         actions[Math.floor(Math.random() * actions.length)],
         { user_agent: 'Mozilla/5.0', ip: '192.168.1.' + Math.floor(Math.random() * 255) }],
        { prepare: true }
      );
    }
  }

  console.log('\n[Seed] ✅ All data seeded successfully!');
  console.log('[Seed] Login credentials:');
  console.log('  admin@elearn.com / password123');
  console.log('  alice@instructor.com / password123');
  console.log('  charlie@student.com / password123');
  await client.shutdown();
}

seed().catch(err => { console.error(err); process.exit(1); });
