import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './styles/global.css';

import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Layout/Navbar';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import LessonPlayer from './pages/LessonPlayer';
import StudentDashboard from './pages/StudentDashboard';
import InstructorDashboard from './pages/InstructorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Quiz from './pages/Quiz';

function PrivateRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.user_role)) {
    // Redirect to role-specific dashboard
    const roleRedirects = {
      student: '/student-dashboard',
      instructor: '/instructor-dashboard',
      admin: '/admin-dashboard'
    };
    return <Navigate to={roleRedirects[user.user_role] || '/'} />;
  }
  return children;
}

function AppRoutes() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:id" element={<CourseDetail />} />
        <Route path="/courses/:courseId/lesson/:lessonOrder" element={
          <PrivateRoute><LessonPlayer /></PrivateRoute>
        }/>
        <Route path="/courses/:courseId/quiz" element={
          <PrivateRoute><Quiz /></PrivateRoute>
        }/>
        <Route path="/student-dashboard" element={
          <PrivateRoute roles={['student']}><StudentDashboard /></PrivateRoute>
        }/>
        <Route path="/instructor-dashboard" element={
          <PrivateRoute roles={['instructor']}><InstructorDashboard /></PrivateRoute>
        }/>
        <Route path="/admin-dashboard" element={
          <PrivateRoute roles={['admin']}><AdminDashboard /></PrivateRoute>
        }/>
        <Route path="/dashboard" element={<Navigate to="/student-dashboard" />} /> {/* Backward compatibility */}
        <Route path="/instructor" element={<Navigate to="/instructor-dashboard" />} /> {/* Backward compatibility */}
      </Routes>
      <ToastContainer position="bottom-right" theme="dark" autoClose={3000} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
