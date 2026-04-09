import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import './Dashboard.css';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [activity, setActivity] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wsMsg, setWsMsg] = useState(null);

  useWebSocket((msg) => setWsMsg(msg));

  useEffect(() => {
    Promise.all([
      api.get('/my/enrollments'),
      api.get('/recommendations'),
      api.get('/my/activity'),
      api.get('/my/quiz-attempts'),
    ]).then(([e, r, a, q]) => {
      setEnrollments(e.data.enrollments || []);
      setRecommendations(r.data.recommendations || []);
      setActivity(a.data.activities || []);
      setAttempts(q.data.attempts || []);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-center"><div className="spinner" /></div>;

  const normalizeBool = (value) => {
    if (typeof value === 'string') return value === 'true';
    return Boolean(value);
  };

  const completed = enrollments.filter(e => normalizeBool(e.completed)).length;
  const avgProgress = enrollments.length
    ? (enrollments.reduce((s, e) => s + (parseFloat(e.progress) || 0), 0) / enrollments.length).toFixed(1)
    : 0;

  return (
    <div className="dashboard container" style={{ paddingTop: 40, paddingBottom: 60 }}>
      {/* Header */}
      <div className="dash-header">
        <div>
          <h1>Welcome back, {user?.full_name || user?.username} 👋</h1>
          <p style={{ color: 'var(--text-muted)' }}>Continue your learning journey</p>
        </div>
        <img src={user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username}`}
          alt="avatar" className="dash-avatar" />
      </div>

      {wsMsg && (
        <div className="ws-banner">⚡ Live: {wsMsg.message || wsMsg.type}</div>
      )}

      {/* Stats */}
      <div className="dash-stats">
        {[
          { label: 'Enrolled Courses', value: enrollments.length, icon: '📚', color: 'var(--accent)' },
          { label: 'Completed', value: completed, icon: '✅', color: 'var(--accent2)' },
          { label: 'Avg Progress', value: `${avgProgress}%`, icon: '📈', color: 'var(--accent3)' },
          { label: 'Quiz Attempts', value: attempts.length, icon: '🧠', color: 'var(--danger)' },
        ].map(s => (
          <div key={s.label} className="stat-card card">
            <span className="stat-icon">{s.icon}</span>
            <span className="stat-value" style={{ color: s.color }}>{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {/* My Courses */}
      <section className="dash-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2>My Courses</h2>
          <Link to="/courses" className="btn btn-outline btn-sm">Browse more →</Link>
        </div>
        {enrollments.length === 0 ? (
          <div className="empty-state">
            <span>🎓</span>
            <p>No courses yet. <Link to="/courses">Start learning!</Link></p>
          </div>
        ) : (
          <div className="enrollment-list">
            {enrollments.map(e => (
              <div key={`enrollment-${e.course_id}`} className="enrollment-row card">
                <img src={e.thumbnail_url || `https://picsum.photos/seed/${e.course_id}/200/120`}
                  alt={e.course_title} className="enr-thumb" />
                <div className="enr-info">
                  <h3>{e.course_title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>by {e.instructor_name}</p>
                  <div className="enr-progress">
                    <div className="progress-bar" style={{ flex: 1 }}>
                      <div className="progress-bar__fill" style={{ width: `${parseFloat(e.progress) || 0}%` }} />
                    </div>
                    <span className="enr-pct">{parseFloat(e.progress || 0).toFixed(0)}%</span>
                    {normalizeBool(e.completed) && <span className="badge badge-green">Done</span>}
                  </div>
                </div>
                <Link to={`/courses/${e.course_id}/lesson/1`} className="btn btn-primary btn-sm">
                  {parseFloat(e.progress) > 0 ? 'Continue' : 'Start'}
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quiz Attempts */}
      {attempts.length > 0 && (
        <section className="dash-section">
          <h2 style={{ marginBottom: 16 }}>Recent Quiz Attempts</h2>
          <div className="attempts-grid">
            {attempts.slice(0, 6).map((a, i) => (
              <div key={i} className={`attempt-card card ${a.passed ? 'passed' : 'failed'}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="attempt-score">{a.score}%</span>
                  <span className={`badge ${a.passed ? 'badge-green' : 'badge-red'}`}>
                    {a.passed ? 'Passed' : 'Failed'}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                  {new Date(a.attempted_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <section className="dash-section">
          <h2 style={{ marginBottom: 16 }}>Recommended For You</h2>
          <div className="grid-3">
            {recommendations.slice(0, 3).map(c => (
              <Link key={`recommendation-${c.course_id}`} to={`/courses/${c.course_id}`} className="rec-card card">
                <img src={c.thumbnail_url} alt={c.title} className="rec-thumb" />
                <div className="rec-body">
                  <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>{c.category}</span>
                  <h4>{c.title}</h4>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>by {c.instructor_name}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Activity log */}
      {activity.length > 0 && (
        <section className="dash-section">
          <h2 style={{ marginBottom: 16 }}>Recent Activity</h2>
          <div className="activity-list">
            {activity.slice(0, 8).map((a, i) => (
              <div key={i} className="activity-row">
                <span className="activity-dot" />
                <span className="badge badge-purple">{a.action}</span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {new Date(a.event_time).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}