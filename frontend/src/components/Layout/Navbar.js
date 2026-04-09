import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const isActive = (path) => location.pathname.startsWith(path) ? 'active' : '';

  return (
    <nav className="navbar">
      <div className="navbar__inner">
        <Link to="/" className="navbar__logo">
          <span className="logo-icon">⬡</span>
          <span className="logo-text">ELearn<span className="logo-accent">DB</span></span>
        </Link>

        <div className={`navbar__links ${menuOpen ? 'open' : ''}`}>
          <Link to="/courses" className={isActive('/courses')}>Courses</Link>
          {user && user.user_role === 'student' && <Link to="/student-dashboard" className={isActive('/student-dashboard')}>Dashboard</Link>}
          {user && user.user_role === 'instructor' && <Link to="/instructor-dashboard" className={isActive('/instructor-dashboard')}>Dashboard</Link>}
          {user && user.user_role === 'admin' && <Link to="/admin-dashboard" className={isActive('/admin-dashboard')}>Dashboard</Link>}
          {user?.user_role === 'instructor' && <Link to="/instructor-dashboard" className={isActive('/instructor-dashboard')}>Teach</Link>}
          {user?.user_role === 'admin' && <Link to="/admin-dashboard" className={isActive('/admin-dashboard')}>Admin</Link>}
        </div>

        <div className="navbar__right">
          {user ? (
            <div className="navbar__user">
              <img src={user.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
                   alt={user.username} className="navbar__avatar" />
              <span className="navbar__username">{user.username}</span>
              <span className={`badge badge-${user.user_role === 'admin' ? 'red' : user.user_role === 'instructor' ? 'gold' : 'purple'}`}>
                {user.user_role}
              </span>
              <button className="btn btn-outline btn-sm" onClick={handleLogout}>Logout</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 10 }}>
              <Link to="/login" className="btn btn-outline btn-sm">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Sign Up</Link>
            </div>
          )}
          <button className="navbar__hamburger" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        </div>
      </div>
    </nav>
  );
}
