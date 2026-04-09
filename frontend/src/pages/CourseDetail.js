import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './CourseDetail.css';

export default function CourseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [enrolled, setEnrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [enrolling, setEnrolling] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });

  useEffect(() => {
    Promise.all([
      api.get(`/courses/${id}`),
      api.get(`/courses/${id}/lessons`),
      api.get(`/courses/${id}/reviews`),
      api.get(`/courses/${id}/quizzes`),
    ]).then(([c, l, r, q]) => {
      setCourse(c.data);
      setLessons(l.data.lessons || []);
      setReviews(r.data.reviews || []);
      setQuizzes(q.data.quizzes || []);
    }).catch(() => toast.error('Failed to load course'));

    if (user) {
      api.get(`/enroll/check/${id}`).then(r => {
        setEnrolled(r.data.enrolled);
        setProgress(r.data.enrollment?.progress || 0);
      }).catch(() => {});
      // Also fetch actual progress
      api.get(`/courses/${id}/progress`).then(r => {
        setProgress(r.data.percentage || 0);
      }).catch(() => {});
    }
  }, [id, user]);

  const handleEnroll = async () => {
    if (!user) return toast.error('Please login to enroll');
    setEnrolling(true);
    try {
      await api.post('/enroll', { course_id: id });
      setEnrolled(true);
      toast.success('Enrolled successfully!');
    } catch (err) { toast.error(err.response?.data?.error || 'Enrollment failed'); }
    finally { setEnrolling(false); }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/courses/${id}/reviews`, reviewForm);
      toast.success('Review added!');
      const r = await api.get(`/courses/${id}/reviews`);
      setReviews(r.data.reviews || []);
      setReviewForm({ rating: 5, comment: '' });
    } catch { toast.error('Failed to add review'); }
  };

  if (!course) return <div className="page-center"><div className="spinner" /></div>;

  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const formatDuration = (s) => `${Math.floor(s / 60)}m ${s % 60}s`;
  const courseCompleted = progress >= 100;

  return (
    <div className="course-detail">
      {/* Hero banner */}
      <div className="cd-hero" style={{ backgroundImage: `url(${course.thumbnail_url})` }}>
        <div className="cd-hero__overlay">
          <div className="container">
            <div className="cd-hero__inner">
              <span className={`badge badge-${course.level === 'beginner' ? 'green' : course.level === 'intermediate' ? 'gold' : 'red'}`}>
                {course.level}
              </span>
              <h1 className="cd-title">{course.title}</h1>
              <p className="cd-desc">{course.description}</p>
              <div className="cd-meta">
                <span className="stars">{stars(Math.round(course.rating || 0))}</span>
                <span>{parseFloat(course.rating || 0).toFixed(1)}</span>
                <span className="sep">·</span>
                <span>{(course.total_students || 0).toLocaleString()} students</span>
                <span className="sep">·</span>
                <span>by <strong>{course.instructor_name}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="cd-layout">
          {/* Main content */}
          <div className="cd-main">
            {/* Lessons */}
            <section className="cd-section">
              <h2>Course Content</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
                {lessons.length} lessons · {course.category}
              </p>
              <div className="lessons-list">
                {lessons.map((lesson, i) => (
                  <div key={lesson.lesson_id} className="lesson-row">
                    <div className="lesson-num">{i + 1}</div>
                    <div className="lesson-info">
                      <span className="lesson-title">{lesson.title}</span>
                      <span className="lesson-dur">{formatDuration(lesson.duration_secs || 0)}</span>
                    </div>
                    {enrolled ? (
                      <Link to={`/courses/${id}/lesson/${lesson.lesson_order}`}
                        className="btn btn-outline btn-sm">Watch →</Link>
                    ) : lesson.is_preview ? (
                      <span className="badge badge-green" style={{ fontSize: 11 }}>Preview</span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>🔒</span>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Quizzes */}
            {quizzes.length > 0 && enrolled && (
              <section className="cd-section">
                <h2>📝 Quizzes</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
                  Test your knowledge with {quizzes.length} quiz{quizzes.length !== 1 ? 'zes' : ''}
                </p>
                <div className="quizzes-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16, marginBottom: 24 }}>
                  {quizzes.map((q) => (
                    <div key={q.quiz_id} className="quiz-card card" style={{ padding: 16, cursor: 'pointer', transition: 'all 0.3s' }}>
                      <h3 style={{ marginBottom: 8 }}>{q.title}</h3>
                      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                        {q.questions?.length || 0} questions · Pass: {q.pass_score}%
                      </p>
                      <Link to={`/courses/${id}/quiz`} className="btn btn-primary btn-sm" style={{ width: '100%', textAlign: 'center' }}>
                        Take Quiz →
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Reviews */}
            <section className="cd-section">
              <h2>Reviews</h2>
              {enrolled && (
                <form onSubmit={submitReview} className="review-form">
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                    <label style={{ color: 'var(--text-muted)', fontSize: 13 }}>Rating:</label>
                    <select value={reviewForm.rating}
                      onChange={e => setReviewForm(f => ({ ...f, rating: parseInt(e.target.value) }))}
                      style={{ width: 'auto' }}>
                      {[5,4,3,2,1].map(n => <option key={n} value={n}>{stars(n)}</option>)}
                    </select>
                  </div>
                  <textarea rows={3} value={reviewForm.comment} required
                    onChange={e => setReviewForm(f => ({ ...f, comment: e.target.value }))}
                    placeholder="Share your experience..." />
                  <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>Post Review</button>
                </form>
              )}
              <div className="reviews-list">
                {reviews.map((r, i) => (
                  <div key={i} className="review-card card">
                    <div className="review-header">
                      <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${r.username}`}
                        alt={r.username} className="review-avatar" />
                      <div>
                        <span className="review-user">{r.username}</span>
                        <div className="stars" style={{ fontSize: 13 }}>{stars(r.rating || 5)}</div>
                      </div>
                    </div>
                    <p style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 8 }}>{r.comment}</p>
                  </div>
                ))}
                {reviews.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No reviews yet. Be the first!</p>}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="cd-sidebar">
            <div className="cd-enroll-card card">
              <img src={course.thumbnail_url} alt={course.title} className="cd-thumb" />
              <div className="cd-enroll-body">
                <div className="cd-price">
                  {course.price > 0 ? `₹${parseFloat(course.price).toFixed(0)}` : 'Free'}
                </div>
                {enrolled ? (
                  <>
                    <div className="progress-bar" style={{ marginBottom: 8 }}>
                      <div className="progress-bar__fill" style={{ width: `${progress}%` }} />
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                      {progress.toFixed(1)}% Complete
                    </p>
                    {courseCompleted ? (
                      <div className="badge badge-green" style={{ display: 'inline-flex', width: '100%', justifyContent: 'center', padding: '12px 0' }}>
                        Course Completed ✅
                      </div>
                    ) : (
                      <>
                        <Link to={`/courses/${id}/lesson/1`} className="btn btn-success" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}>
                          Continue Learning →
                        </Link>
                        {quizzes.length > 0 && (
                          <Link to={`/courses/${id}/quiz`} className="btn btn-outline" style={{ width: '100%', justifyContent: 'center' }}>
                            📝 Take Quiz
                          </Link>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                    onClick={handleEnroll} disabled={enrolling}>
                    {enrolling ? 'Enrolling...' : 'Enroll Now'}
                  </button>
                )}
                <div className="cd-course-info">
                  <div className="ci-row"><span>📚</span><span>{course.total_lessons} lessons</span></div>
                  <div className="ci-row"><span>🎯</span><span>{course.level}</span></div>
                  <div className="ci-row"><span>🏷️</span><span>{course.category}</span></div>
                  <div className="ci-row"><span>👥</span><span>{(course.total_students || 0).toLocaleString()} enrolled</span></div>
                </div>
                {course.tags && (
                  <div className="cd-tags">
                    {[...course.tags].map(t => <span key={t} className="badge badge-purple">{t}</span>)}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
