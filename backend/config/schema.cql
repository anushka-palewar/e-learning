-- ============================================================
-- E-Learning Platform - Cassandra Schema
-- Query-driven NoSQL design: no joins, denormalized tables
-- ============================================================

CREATE KEYSPACE IF NOT EXISTS elearning
  WITH replication = {
    'class': 'SimpleStrategy',
    'replication_factor': 1
  }
  AND durable_writes = true;

USE elearning;

-- ============================================================
-- USERS
-- Partition key: user_id (UUID)
-- Lookup by ID; role-based access stored inline
-- ============================================================
CREATE TABLE IF NOT EXISTS users_by_id (
  user_id     UUID PRIMARY KEY,
  email       TEXT,
  username    TEXT,
  password    TEXT,
  "user_role"      TEXT,           -- 'student' | 'instructor' | 'admin'
  full_name   TEXT,
  avatar_url  TEXT,
  bio         TEXT,
  created_at  TIMESTAMP,
  updated_at  TIMESTAMP
);

-- Index on email for login lookup
CREATE INDEX IF NOT EXISTS idx_users_email ON users_by_id (email);

-- ============================================================
-- COURSES
-- Partition key: instructor_id — fetch all courses by instructor
-- Clustering key: created_at DESC for latest-first ordering
-- ============================================================
CREATE TABLE IF NOT EXISTS courses_by_instructor (
  instructor_id   UUID,
  created_at      TIMESTAMP,
  course_id       UUID,
  title           TEXT,
  description     TEXT,
  category        TEXT,
  thumbnail_url   TEXT,
  price           DECIMAL,
  level           TEXT,           -- 'beginner' | 'intermediate' | 'advanced'
  tags            SET<TEXT>,
  rating          FLOAT,
  total_students  INT,
  total_lessons   INT,
  is_published    BOOLEAN,
  instructor_name TEXT,           -- denormalized: avoid join on users
  PRIMARY KEY (instructor_id, created_at, course_id)
) WITH CLUSTERING ORDER BY (created_at DESC, course_id ASC);

-- ============================================================
-- COURSES BY ID — lookup by course_id directly
-- Partition key: course_id
-- ============================================================
CREATE TABLE IF NOT EXISTS courses_by_id (
  course_id       UUID PRIMARY KEY,
  instructor_id   UUID,
  title           TEXT,
  description     TEXT,
  category        TEXT,
  thumbnail_url   TEXT,
  price           DECIMAL,
  level           TEXT,
  tags            SET<TEXT>,
  rating          FLOAT,
  total_students  INT,
  total_lessons   INT,
  is_published    BOOLEAN,
  instructor_name TEXT,
  created_at      TIMESTAMP,
  updated_at      TIMESTAMP
);

-- ============================================================
-- COURSES BY CATEGORY — search/filter use case
-- Partition key: category, clustering: rating DESC
-- ============================================================
CREATE TABLE IF NOT EXISTS courses_by_category (
  category        TEXT,
  rating          FLOAT,
  course_id       UUID,
  title           TEXT,
  instructor_name TEXT,
  thumbnail_url   TEXT,
  price           DECIMAL,
  level           TEXT,
  total_students  INT,
  is_published    BOOLEAN,
  PRIMARY KEY (category, rating, course_id)
) WITH CLUSTERING ORDER BY (rating DESC, course_id ASC);

-- ============================================================
-- ENROLLMENTS BY USER
-- Partition key: user_id — all enrollments for one student
-- ============================================================
CREATE TABLE IF NOT EXISTS enrollments_by_user (
  user_id         UUID,
  enrolled_at     TIMESTAMP,
  course_id       UUID,
  course_title    TEXT,           -- denormalized
  instructor_name TEXT,           -- denormalized
  thumbnail_url   TEXT,           -- denormalized
  category        TEXT,
  progress        FLOAT,          -- 0.0 to 100.0
  completed       BOOLEAN,
  PRIMARY KEY (user_id, enrolled_at, course_id)
) WITH CLUSTERING ORDER BY (enrolled_at DESC, course_id ASC);

-- ============================================================
-- ENROLLMENTS BY COURSE — know who enrolled in a course
-- Partition key: course_id
-- ============================================================
CREATE TABLE IF NOT EXISTS enrollments_by_course (
  course_id   UUID,
  enrolled_at TIMESTAMP,
  user_id     UUID,
  username    TEXT,           -- denormalized
  PRIMARY KEY (course_id, enrolled_at, user_id)
) WITH CLUSTERING ORDER BY (enrolled_at DESC, user_id ASC);

-- ============================================================
-- LESSONS BY COURSE
-- Partition key: course_id — fetch all lessons for a course
-- Clustering key: lesson_order ASC
-- ============================================================
CREATE TABLE IF NOT EXISTS lessons_by_course (
  course_id       UUID,
  lesson_order    INT,
  lesson_id       UUID,
  title           TEXT,
  description     TEXT,
  video_url       TEXT,
  duration_secs   INT,
  is_preview      BOOLEAN,
  resources       LIST<TEXT>,     -- downloadable resource URLs
  created_at      TIMESTAMP,
  PRIMARY KEY (course_id, lesson_order, lesson_id)
) WITH CLUSTERING ORDER BY (lesson_order ASC, lesson_id ASC);

-- ============================================================
-- PROGRESS BY USER + COURSE
-- Partition key: (user_id, course_id) — progress per enrollment
-- Clustering key: lesson_id
-- ============================================================
CREATE TABLE IF NOT EXISTS progress_by_user_course (
  user_id         UUID,
  course_id       UUID,
  lesson_id       UUID,
  watched_secs    INT,
  completed       BOOLEAN,
  last_watched_at TIMESTAMP,
  PRIMARY KEY ((user_id, course_id), lesson_id)
);

-- ============================================================
-- QUIZZES BY COURSE
-- Partition key: course_id
-- ============================================================
CREATE TABLE IF NOT EXISTS quizzes_by_course (
  course_id   UUID,
  quiz_id     UUID,
  title       TEXT,
  questions   TEXT,           -- JSON string of question list
  pass_score  INT,
  created_at  TIMESTAMP,
  PRIMARY KEY (course_id, quiz_id)
);

-- ============================================================
-- QUIZ ATTEMPTS BY USER
-- Partition key: user_id — all attempts by a student
-- ============================================================
CREATE TABLE IF NOT EXISTS quiz_attempts_by_user (
  user_id     UUID,
  attempted_at TIMESTAMP,
  quiz_id     UUID,
  course_id   UUID,
  score       INT,
  passed      BOOLEAN,
  answers     TEXT,           -- JSON string
  PRIMARY KEY (user_id, attempted_at, quiz_id)
) WITH CLUSTERING ORDER BY (attempted_at DESC, quiz_id ASC);

-- ============================================================
-- REVIEWS BY COURSE
-- Partition key: course_id — all reviews for a course
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews_by_course (
  course_id   UUID,
  created_at  TIMESTAMP,
  user_id     UUID,
  username    TEXT,           -- denormalized
  rating      INT,
  comment     TEXT,
  PRIMARY KEY (course_id, created_at, user_id)
) WITH CLUSTERING ORDER BY (created_at DESC, user_id ASC);

-- ============================================================
-- ACTIVITY LOG — user action tracking
-- Partition key: user_id, bucket (day) — time-series log
-- TTL-able for data retention policies
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_log (
  user_id     UUID,
  bucket      TEXT,           -- 'YYYY-MM-DD' for time-bucketing
  event_time  TIMESTAMP,
  event_id    UUID,
  action      TEXT,           -- 'LOGIN' | 'ENROLL' | 'WATCH' | 'QUIZ' | 'SEARCH'
  metadata    MAP<TEXT, TEXT>,
  PRIMARY KEY ((user_id, bucket), event_time, event_id)
) WITH CLUSTERING ORDER BY (event_time DESC, event_id ASC)
  AND default_time_to_live = 2592000;  -- 30-day TTL

-- ============================================================
-- ANALYTICS — popular courses (counter table)
-- Partition key: course_id
-- ============================================================
CREATE TABLE IF NOT EXISTS course_analytics (
  course_id       UUID PRIMARY KEY,
  view_count      COUNTER,
  enroll_count    COUNTER,
  completion_count COUNTER
);

-- ============================================================
-- SEARCH INDEX (denormalized flat table for full-text search)
-- Partition key: keyword bucket (first 2 chars of title)
-- ============================================================
CREATE TABLE IF NOT EXISTS course_search (
  search_key  TEXT,           -- lowercase first word / tag
  course_id   UUID,
  title       TEXT,
  category    TEXT,
  level       TEXT,
  rating      FLOAT,
  instructor_name TEXT,
  thumbnail_url   TEXT,
  is_published    BOOLEAN,
  PRIMARY KEY (search_key, course_id)
);
