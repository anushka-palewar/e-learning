import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.username}!`);
      // Role-based redirect
      const roleRedirects = {
        student: '/student-dashboard',
        instructor: '/instructor-dashboard',
        admin: '/admin-dashboard'
      };
      navigate(roleRedirects[user.user_role] || '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally { setLoading(false); }
  };

  const quickLogin = (email) => setForm({ email, password: 'password123' });

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="auth-header">
          <span className="auth-logo">⬡</span>
          <h1>Welcome Back</h1>
          <p>Sign in to continue learning</p>
        </div>

        <div className="quick-logins">
          <p>Quick login:</p>
          <div className="quick-btns">
            {[
              { label: 'Student', email: 'charlie@student.com' },
              { label: 'Instructor', email: 'alice@instructor.com' },
              { label: 'Admin', email: 'admin@elearn.com' },
            ].map(q => (
              <button key={q.label} className="btn btn-outline btn-sm" onClick={() => quickLogin(q.email)}>
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={form.email} required
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="you@example.com" />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={form.password} required
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder="••••••••" />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="auth-switch">
          No account? <Link to="/register">Create one →</Link>
        </p>
      </div>
    </div>
  );
}
