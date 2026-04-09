import React from 'react';
import { Link } from 'react-router-dom';
import './CourseCard.css';

export default function CourseCard({ course }) {
  const rating = course.rating ? parseFloat(course.rating).toFixed(1) : '0.0';
  const stars = '★'.repeat(Math.round(parseFloat(rating))) + '☆'.repeat(5 - Math.round(parseFloat(rating)));

  return (
    <Link to={`/courses/${course.course_id}`} className="course-card card">
      <div className="course-card__img">
        <img src={course.thumbnail_url || `https://picsum.photos/seed/${course.course_id}/640/360`}
             alt={course.title} loading="lazy" />
        <span className={`badge badge-${course.level === 'beginner' ? 'green' : course.level === 'intermediate' ? 'gold' : 'red'}`}>
          {course.level}
        </span>
      </div>
      <div className="course-card__body">
        <span className="course-card__category">{course.category}</span>
        <h3 className="course-card__title">{course.title}</h3>
        <p className="course-card__instructor">by {course.instructor_name}</p>
        <div className="course-card__meta">
          <span className="stars">{stars}</span>
          <span className="course-card__rating">{rating}</span>
          <span className="course-card__students">({(course.total_students || 0).toLocaleString()})</span>
        </div>
        <div className="course-card__footer">
          <span className="course-card__price">
            {course.price > 0 ? `₹${parseFloat(course.price).toFixed(0)}` : 'Free'}
          </span>
          <span className="course-card__lessons">{course.total_lessons || 0} lessons</span>
        </div>
      </div>
    </Link>
  );
}
