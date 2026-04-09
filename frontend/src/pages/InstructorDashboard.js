import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Instructor.css';

export default function InstructorDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title:'', description:'', category:'Web Development', price:'', level:'beginner', tags:'', thumbnail_url:'' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [quizForm, setQuizForm] = useState({ title: '', questions: [{ q: '', opts: ['', '', '', ''], answer: 0 }], pass_score: 70 });

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    api.get('/instructor/courses').then(r => setCourses(r.data.courses || [])).finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/courses', { ...form, tags: form.tags.split(',').map(t=>t.trim()).filter(Boolean) });
      toast.success('Course created!');
      setShowForm(false);
      setForm({ title:'', description:'', category:'Web Development', price:'', level:'beginner', tags:'', thumbnail_url:'' });
      const r = await api.get('/instructor/courses');
      setCourses(r.data.courses || []);
    } catch(err) { toast.error(err.response?.data?.error || 'Failed to create'); }
    finally { setSaving(false); }
  };

  const togglePublish = async (course) => {
    try {
      await api.put(`/courses/${course.course_id}`, { is_published: !course.is_published });
      toast.success(course.is_published ? 'Unpublished' : 'Published!');
      setCourses(prev => prev.map(c => c.course_id === course.course_id ? { ...c, is_published: !c.is_published } : c));
    } catch { toast.error('Failed to update'); }
  };

  const deleteCourse = async (id) => {
    if (!window.confirm('Delete this course?')) return;
    try {
      await api.delete(`/courses/${id}`);
      toast.success('Deleted');
      setCourses(prev => prev.filter(c => c.course_id !== id));
    } catch { toast.error('Delete failed'); }
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSaving(true);
    try {
      await api.post(`/courses/${selectedCourse.course_id}/quizzes`, quizForm);
      toast.success('Quiz created!');
      setShowQuizForm(false);
      setSelectedCourse(null);
      setQuizForm({ title: '', questions: [{ q: '', opts: ['', '', '', ''], answer: 0 }], pass_score: 70 });
    } catch(err) { toast.error(err.response?.data?.error || 'Failed to create quiz'); }
    finally { setSaving(false); }
  };

  const addQuestion = () => {
    setQuizForm(prev => ({
      ...prev,
      questions: [...prev.questions, { q: '', opts: ['', '', '', ''], answer: 0 }]
    }));
  };

  if (loading) return <div className="page-center"><div className="spinner" /></div>;

  return (
    <div className="instructor-panel container" style={{ paddingTop: 40, paddingBottom: 60 }}>
      {/* Header */}
      <div className="dash-header">
        <div>
          <h1>Instructor Dashboard 📚</h1>
          <p>Create and manage your courses</p>
        </div>
        <img src={user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username}`}
          alt="avatar" className="dash-avatar" />
      </div>

      {/* Create Course Button */}
      <div style={{ marginBottom: 32 }}>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Create New Course'}
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="course-form card" style={{ marginBottom: 32 }}>
          <h3>Create Course</h3>
          <form onSubmit={handleCreate}>
            <div className="form-grid">
              <input type="text" placeholder="Course Title" value={form.title} onChange={set('title')} required />
              <select value={form.category} onChange={set('category')}>
                {['Web Development', 'Data Science', 'Mobile Dev', 'DevOps', 'Design', 'Cybersecurity'].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={form.level} onChange={set('level')}>
                {['beginner', 'intermediate', 'advanced'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <input type="number" placeholder="Price (₹)" value={form.price} onChange={set('price')} min="0" step="0.01" />
            </div>
            <textarea rows={4} placeholder="Description" value={form.description} onChange={set('description')} required />
            <input type="url" placeholder="Thumbnail Image URL" value={form.thumbnail_url} onChange={set('thumbnail_url')} />
            <input type="text" placeholder="Tags (comma separated)" value={form.tags} onChange={set('tags')} />
            <button className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Course'}
            </button>
          </form>
        </div>
      )}

      {/* Create Quiz Form */}
      {showQuizForm && selectedCourse && (
        <div className="course-form card" style={{ marginBottom: 32 }}>
          <h3>Create Quiz for: {selectedCourse.title}</h3>
          <form onSubmit={handleCreateQuiz}>
            <input type="text" placeholder="Quiz Title" value={quizForm.title} 
              onChange={e => setQuizForm(f => ({ ...f, title: e.target.value }))} required style={{ marginBottom: 12 }} />
            <input type="number" placeholder="Pass Score (%)" value={quizForm.pass_score} min="0" max="100"
              onChange={e => setQuizForm(f => ({ ...f, pass_score: parseInt(e.target.value) }))} required style={{ marginBottom: 12 }} />
            
            <h4 style={{ marginTop: 16, marginBottom: 12 }}>Questions</h4>
            {quizForm.questions.map((q, qIdx) => (
              <div key={qIdx} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12 }}>
                <input type="text" placeholder={`Question ${qIdx + 1}`} value={q.q}
                  onChange={e => {
                    const newQuestions = [...quizForm.questions];
                    newQuestions[qIdx].q = e.target.value;
                    setQuizForm(f => ({ ...f, questions: newQuestions }));
                  }} required style={{ marginBottom: 12, width: '100%' }} />
                
                {q.opts.map((opt, optIdx) => (
                  <input key={optIdx} type="text" placeholder={`Option ${String.fromCharCode(65 + optIdx)}`} value={opt}
                    onChange={e => {
                      const newQuestions = [...quizForm.questions];
                      newQuestions[qIdx].opts[optIdx] = e.target.value;
                      setQuizForm(f => ({ ...f, questions: newQuestions }));
                    }} required style={{ marginBottom: 8, width: '100%' }} />
                ))}
                
                <select value={q.answer}
                  onChange={e => {
                    const newQuestions = [...quizForm.questions];
                    newQuestions[qIdx].answer = parseInt(e.target.value);
                    setQuizForm(f => ({ ...f, questions: newQuestions }));
                  }} style={{ marginBottom: 12, width: '100%' }}>
                  {[0, 1, 2, 3].map(i => <option key={i} value={i}>Correct Answer: {String.fromCharCode(65 + i)}</option>)}
                </select>
              </div>
            ))}
            
            <button type="button" className="btn btn-outline" onClick={addQuestion} style={{ marginBottom: 12 }}>
              + Add Question
            </button>
            
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating...' : 'Create Quiz'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => { setShowQuizForm(false); setSelectedCourse(null); }}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Courses List */}
      <div className="courses-grid">
        {courses.map(c => (
          <div key={c.course_id} className="course-card card">
            <img src={c.thumbnail_url} alt={c.title} className="course-thumb" />
            <div className="course-body">
              <span className={`badge ${c.is_published?'badge-green':'badge-red'}`}>{c.is_published?'Published':'Draft'}</span>
              <h4>{c.title}</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{c.category} · {c.level}</p>
              <div className="course-stats">
                <span>👥 {c.total_students || 0} students</span>
                <span>⭐ {(c.rating || 0).toFixed(1)}</span>
              </div>
              <div className="course-actions">
                <Link to={`/courses/${c.course_id}`} className="btn btn-outline btn-sm">View</Link>
                <button className="btn btn-outline btn-sm" onClick={() => { setSelectedCourse(c); setShowQuizForm(true); }}>📝 Quiz</button>
                <button className="btn btn-outline btn-sm" onClick={() => togglePublish(c)}>
                  {c.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => deleteCourse(c.course_id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
        {courses.length === 0 && (
          <div className="empty-state">
            <span>📝</span>
            <p>No courses yet. Create your first course!</p>
          </div>
        )}
      </div>
    </div>
  );
}