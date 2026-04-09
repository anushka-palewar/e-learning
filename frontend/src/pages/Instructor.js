import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Instructor.css';

export default function InstructorPanel() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title:'', description:'', category:'Web Development', price:'', level:'beginner', tags:'' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
      setForm({ title:'', description:'', category:'Web Development', price:'', level:'beginner', tags:'' });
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

  return (
    <div className="instructor container" style={{ paddingTop: 40, paddingBottom: 60 }}>
      <div className="inst-header">
        <div>
          <h1>Instructor Panel</h1>
          <p style={{ color: 'var(--text-muted)' }}>Manage your courses and content</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Cancel' : '+ New Course'}
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="inst-form card">
          <h3 style={{ marginBottom: 20 }}>Create New Course</h3>
          <form onSubmit={handleCreate} className="course-form">
            <div className="form-row">
              <div className="form-group">
                <label>Title</label>
                <input value={form.title} onChange={set('title')} required placeholder="Course title" />
              </div>
              <div className="form-group">
                <label>Price (₹)</label>
                <input type="number" value={form.price} onChange={set('price')} placeholder="0 = Free" min="0" />
              </div>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea rows={3} value={form.description} onChange={set('description')} required placeholder="What will students learn?" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Category</label>
                <select value={form.category} onChange={set('category')}>
                  {['Web Development','Data Science','Mobile Dev','DevOps','Design','Cybersecurity'].map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Level</label>
                <select value={form.level} onChange={set('level')}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Tags (comma separated)</label>
              <input value={form.tags} onChange={set('tags')} placeholder="react, nodejs, web" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Course'}
            </button>
          </form>
        </div>
      )}

      {/* Stats */}
      <div className="inst-stats">
        <div className="stat-card card"><span className="stat-icon">📚</span><span className="stat-value" style={{color:'var(--accent)'}}>{courses.length}</span><span className="stat-label">Total Courses</span></div>
        <div className="stat-card card"><span className="stat-icon">✅</span><span className="stat-value" style={{color:'var(--accent2)'}}>{courses.filter(c=>c.is_published).length}</span><span className="stat-label">Published</span></div>
        <div className="stat-card card"><span className="stat-icon">👥</span><span className="stat-value" style={{color:'var(--accent3)'}}>{courses.reduce((s,c)=>s+(c.total_students||0),0).toLocaleString()}</span><span className="stat-label">Total Students</span></div>
      </div>

      {/* Course list */}
      {loading ? <div className="page-center"><div className="spinner"/></div> : (
        <div className="inst-courses">
          {courses.length === 0 ? (
            <div className="empty-state"><span>📝</span><p>No courses yet. Create your first one!</p></div>
          ) : courses.map(c => (
            <div key={c.course_id} className="inst-course-row card">
              <img src={c.thumbnail_url||`https://picsum.photos/seed/${c.course_id}/200/120`} alt={c.title} className="inst-thumb"/>
              <div className="inst-course-info">
                <h3>{c.title}</h3>
                <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:6}}>
                  <span className={`badge badge-${c.level==='beginner'?'green':c.level==='intermediate'?'gold':'red'}`}>{c.level}</span>
                  <span className="badge badge-purple">{c.category}</span>
                  <span className={`badge ${c.is_published?'badge-green':'badge-red'}`}>{c.is_published?'Published':'Draft'}</span>
                </div>
                <p style={{fontSize:13,color:'var(--text-muted)',marginTop:6}}>
                  {c.total_students||0} students · ₹{parseFloat(c.price||0).toFixed(0)} · {c.total_lessons||0} lessons
                </p>
              </div>
              <div className="inst-actions">
                <Link to={`/courses/${c.course_id}`} className="btn btn-outline btn-sm">View</Link>
                <button className={`btn btn-sm ${c.is_published?'btn-outline':'btn-success'}`} onClick={()=>togglePublish(c)}>
                  {c.is_published?'Unpublish':'Publish'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={()=>deleteCourse(c.course_id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
