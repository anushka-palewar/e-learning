# ELearnDB — E-Learning Platform

## Project Summary

This project is a full-stack E-Learning Platform built using **React.js**, **Node.js**, and **Apache Cassandra (NoSQL)**.

It focuses on query-based data modeling, using denormalization and partitioning to handle scalable data like users, courses, enrollments, and progress tracking — without using joins. The system supports authentication, course management, enrollments, video learning, quizzes, and progress tracking, optimized for high performance and distributed data handling.

---

## Prerequisites

- Node.js 18+
- Apache Cassandra 4.x (installed locally)
- Git

---

## Setup Steps

### 1. Install & Start Cassandra Locally

**Ubuntu/Debian:**
```bash
sudo apt install cassandra
sudo systemctl start cassandra
sudo systemctl enable cassandra
```

**macOS (Homebrew):**
```bash
brew install cassandra
brew services start cassandra
```

Verify Cassandra is running:
```bash
cqlsh -e "describe keyspaces"
```

---

### 2. Clone the Repository

```bash
git clone https://github.com/your-username/elearning-platform.git
cd elearning-platform
```

---

### 3. Run Backend

```bash
cd backend
cp .env.example .env
npm install
node scripts/initDb.js     # Creates keyspace + all tables
node scripts/seed.js       # Inserts sample data
npm run dev                # Starts on http://localhost:5000
```

---

### 4. Run Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm start                  # Starts on http://localhost:3000
```

---

## Demo Accounts

Password for all accounts: `password123`

| Role       | Email                    |
|------------|--------------------------|
| Student    | charlie@student.com      |
| Instructor | alice@instructor.com     |
| Admin      | admin@elearn.com         |

---

## Project Structure

```
elearning-platform/
├── backend/
│   ├── config/
│   │   ├── cassandra.js        # Cassandra client (connects to 127.0.0.1)
│   │   └── schema.cql          # All table definitions
│   ├── controllers/            # Route handlers
│   ├── middleware/auth.js      # JWT middleware
│   ├── routes/index.js         # All API routes
│   ├── scripts/
│   │   ├── initDb.js           # Initialize keyspace + tables
│   │   └── seed.js             # Sample data
│   ├── services/
│   └── server.js               # Express + WebSocket server
├── frontend/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── pages/
│       ├── services/api.js
│       └── App.js
├── .gitignore
└── README.md
```

---

## API

- REST API: `http://localhost:5000/api`
- WebSocket: `ws://localhost:5000/ws?userId=<user_id>`
- Health check: `http://localhost:5000/health`

---

## Cassandra Tables

| Table | Partition Key | Purpose |
|---|---|---|
| `users_by_id` | user_id | User lookup |
| `courses_by_instructor` | instructor_id | Courses by instructor |
| `courses_by_id` | course_id | Single course lookup |
| `courses_by_category` | category | Browse by category |
| `enrollments_by_user` | user_id | Student enrollments |
| `enrollments_by_course` | course_id | Course enrollment list |
| `lessons_by_course` | course_id | Course curriculum |
| `progress_by_user_course` | (user_id, course_id) | Lesson progress |
| `quizzes_by_course` | course_id | Quizzes per course |
| `quiz_attempts_by_user` | user_id | Quiz history |
| `reviews_by_course` | course_id | Course reviews |
| `activity_log` | (user_id, bucket) | Time-bucketed events |
| `course_analytics` | course_id | Counter stats |
| `course_search` | search_key | Keyword search |
