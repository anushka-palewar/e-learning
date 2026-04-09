import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import './LessonPlayer.css';

export default function LessonPlayer() {
  const { courseId, lessonOrder } = useParams();
  const [lessons, setLessons] = useState([]);
  const [currentLesson, setCurrentLesson] = useState(null);
  const [progress, setProgress] = useState({});
  const [progressPct, setProgressPct] = useState(0);
  const progressTimer = useRef(null);

  useEffect(() => {
    api.get(`/courses/${courseId}/lessons`).then(r => {
      const ls = r.data.lessons || [];
      setLessons(ls);
      const lesson = ls.find(l => l.lesson_order === parseInt(lessonOrder)) || ls[0];
      setCurrentLesson(lesson);
    });
    api.get(`/courses/${courseId}/progress`).then(r => {
      const map = {};
      (r.data.progress || []).forEach(p => { map[p.lesson_id] = p; });
      setProgress(map);
      setProgressPct(r.data.percentage || 0);
    }).catch(() => {});
  }, [courseId, lessonOrder]);

  const markComplete = async (lessonId, watchedSecs) => {
    try {
      const r = await api.post(`/courses/${courseId}/progress`, {
        lesson_id: lessonId, watched_secs: watchedSecs, completed: true,
      });
      setProgressPct(r.data.progress || 0);
      setProgress(prev => ({ ...prev, [lessonId]: { completed: true, watched_secs: watchedSecs } }));
      toast.success('Lesson marked complete! 🎉');
    } catch { toast.error('Failed to update progress'); }
  };

  if (!currentLesson) return <div className="page-center"><div className="spinner" /></div>;

  const prevLesson = lessons.find(l => l.lesson_order === currentLesson.lesson_order - 1);
  const nextLesson = lessons.find(l => l.lesson_order === currentLesson.lesson_order + 1);
  const isCompleted = progress[currentLesson.lesson_id]?.completed;

  return (
    <div className="lesson-player">
      {/* Video */}
      <div className="lp-main">
        <div className="video-container">
          <video
            key={currentLesson.video_url}
            controls
            className="video-el"
            onEnded={() => markComplete(currentLesson.lesson_id, currentLesson.duration_secs || 600)}
          >
            <source src={currentLesson.video_url} type="video/mp4" />
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 40 }}>
              Video player preview — connect real video URLs in production.<br />
              <a href={currentLesson.video_url} target="_blank" rel="noreferrer">Open video link</a>
            </p>
          </video>
        </div>

        <div className="lp-lesson-info">
          <h2>{currentLesson.title}</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>{currentLesson.description}</p>

          <div className="lp-nav">
            {prevLesson ? (
              <Link to={`/courses/${courseId}/lesson/${prevLesson.lesson_order}`}
                className="btn btn-outline">← Previous</Link>
            ) : <div />}
            {!isCompleted && (
              <button className="btn btn-success"
                onClick={() => markComplete(currentLesson.lesson_id, currentLesson.duration_secs || 600)}>
                ✓ Mark Complete
              </button>
            )}
            {nextLesson && (
              <Link to={`/courses/${courseId}/lesson/${nextLesson.lesson_order}`}
                className="btn btn-primary">Next →</Link>
            )}
          </div>

          <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <Link to={`/courses/${courseId}/quiz`}
              className="btn btn-outline" style={{ width: '100%', justifyContent: 'center', textDecoration: 'none' }}>
              📝 Take Quiz
            </Link>
          </div>
        </div>
      </div>

      {/* Sidebar: lesson list */}
      <aside className="lp-sidebar">
        <div className="lp-progress-header">
          <span style={{ fontWeight: 600 }}>Your Progress</span>
          <span style={{ color: 'var(--accent2)', fontWeight: 700 }}>{progressPct.toFixed(0)}%</span>
        </div>
        <div className="progress-bar" style={{ marginBottom: 20 }}>
          <div className="progress-bar__fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="lp-lesson-list">
          {lessons.map(lesson => {
            const done = progress[lesson.lesson_id]?.completed;
            const isCur = lesson.lesson_id === currentLesson.lesson_id;
            return (
              <Link key={lesson.lesson_id}
                to={`/courses/${courseId}/lesson/${lesson.lesson_order}`}
                className={`lp-lesson-item ${isCur ? 'current' : ''} ${done ? 'done' : ''}`}>
                <span className="lp-lesson-check">{done ? '✓' : lesson.lesson_order}</span>
                <span className="lp-lesson-name">{lesson.title}</span>
              </Link>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
