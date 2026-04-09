import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Dashboard.css'; // Reuse dashboard styles

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/stats').then(r => setStats(r.data.stats || {})).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-center"><div className="spinner" /></div>;

  return (
    <div className="dashboard container" style={{ paddingTop: 40, paddingBottom: 60 }}>
      {/* Header */}
      <div className="dash-header">
        <div>
          <h1>Admin Dashboard 👑</h1>
          <p>Manage the platform</p>
        </div>
        <img src={user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username}`}
          alt="avatar" className="dash-avatar" />
      </div>

      {/* Stats */}
      <div className="dash-stats">
        {[
          { label: 'Total Users', value: stats.totalUsers || 0, icon: '👥', color: 'var(--accent)' },
          { label: 'Total Courses', value: stats.totalCourses || 0, icon: '📚', color: 'var(--accent2)' },
          { label: 'Enrollments', value: stats.totalEnrollments || 0, icon: '📈', color: 'var(--accent3)' },
          { label: 'Revenue', value: `₹${stats.totalRevenue || 0}`, icon: '💰', color: 'var(--danger)' },
        ].map(s => (
          <div key={s.label} className="stat-card card">
            <span className="stat-icon">{s.icon}</span>
            <span className="stat-value" style={{ color: s.color }}>{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Admin Actions */}
      <section className="dash-section">
        <h2>Management Tools</h2>
        <div className="grid-3">
          <Link to="/admin/users" className="rec-card card">
            <div className="rec-body">
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>👥</span>
              <h4>User Management</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Manage users, roles, and permissions</p>
            </div>
          </Link>
          <Link to="/admin/courses" className="rec-card card">
            <div className="rec-body">
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>📚</span>
              <h4>Course Oversight</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Review and moderate courses</p>
            </div>
          </Link>
          <Link to="/admin/analytics" className="rec-card card">
            <div className="rec-body">
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>📊</span>
              <h4>Platform Analytics</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>View detailed statistics</p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}