import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import CourseCard from '../components/Course/CourseCard';
import './Home.css';

const CATEGORIES = ['Web Development', 'Data Science', 'Mobile Dev', 'DevOps', 'Design', 'Cybersecurity'];

export default function Home() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/courses?page_size=8').then(r => setCourses(r.data.courses || [])).finally(() => setLoading(false));
  }, []);

  return (
    <div className="home">
      {/* Hero */}
      <section className="hero">
        <div className="hero__content">
          <div className="hero__badge badge badge-purple">⚡ NoSQL-Powered Platform</div>
          <h1 className="hero__title">
            Learn Without <br /><span className="gradient-text">Limits</span>
          </h1>
          <p className="hero__sub">
            A distributed e-learning platform built on Apache Cassandra — designed for massive scale,
            real-time progress tracking, and zero downtime.
          </p>
          <div className="hero__actions">
            <Link to="/courses" className="btn btn-primary">Browse Courses</Link>
            <Link to="/register" className="btn btn-outline">Get Started Free</Link>
          </div>
          <div className="hero__stats">
            {[['10K+', 'Students'], ['200+', 'Courses'], ['99.9%', 'Uptime'], ['∞', 'Scalable']].map(([v, l]) => (
              <div key={l} className="hero__stat">
                <span className="hero__stat-value">{v}</span>
                <span className="hero__stat-label">{l}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="hero__visual">
          <div className="db-visual">
            <div className="db-node">Cassandra<br/><small>Node 1</small></div>
            <div className="db-node">Cassandra<br/><small>Node 2</small></div>
            <div className="db-node">Cassandra<br/><small>Node 3</small></div>
            <div className="db-center">Ring<br/>Cluster</div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="section">
        <div className="container">
          <h2 className="section-title">Explore Categories</h2>
          <div className="categories">
            {CATEGORIES.map(cat => (
              <Link key={cat} to={`/courses?category=${encodeURIComponent(cat)}`} className="category-chip">
                {cat}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Courses */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Featured Courses</h2>
            <Link to="/courses" className="btn btn-outline btn-sm">View All →</Link>
          </div>
          {loading ? (
            <div className="page-center"><div className="spinner" /></div>
          ) : (
            <div className="grid-4">
              {courses.map(c => <CourseCard key={c.course_id} course={c} />)}
            </div>
          )}
        </div>
      </section>

      {/* Architecture callout */}
      <section className="section arch-section">
        <div className="container">
          <div className="arch-card card">
            <div className="arch-text">
              <h2>Built on Apache Cassandra</h2>
              <p>Query-driven schema design with proper partition keys, denormalization, and ring-based distribution.
                No joins. No single points of failure. Just scale.</p>
              <div className="arch-tables">
                {['users_by_id','courses_by_instructor','enrollments_by_user','lessons_by_course',
                  'progress_by_user_course','quiz_attempts_by_user','activity_log'].map(t => (
                  <span key={t} className="table-chip">{t}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
