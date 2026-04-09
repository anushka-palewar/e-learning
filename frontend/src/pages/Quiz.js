import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import './Quiz.css';

export default function Quiz() {
  const { courseId } = useParams();
  const [quizzes, setQuizzes] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/courses/${courseId}/quizzes`).then(r => setQuizzes(r.data.quizzes || [])).finally(()=>setLoading(false));
  }, [courseId]);

  const startQuiz = (quiz) => { setActiveQuiz(quiz); setAnswers({}); setResult(null); };

  const handleAnswer = (qi, ai) => setAnswers(prev => ({ ...prev, [qi]: ai }));

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    const answersArr = activeQuiz.questions.map((_, i) => answers[i] ?? -1);
    try {
      const r = await api.post('/quizzes/submit', {
        quiz_id: activeQuiz.quiz_id, course_id: courseId, answers: answersArr,
      });
      setResult(r.data);
    } catch { toast.error('Submission failed'); }
  };

  if (loading) return <div className="page-center"><div className="spinner"/></div>;

  return (
    <div className="quiz-page container" style={{paddingTop:40,paddingBottom:60}}>
      <h1 style={{marginBottom:8}}>Quizzes</h1>
      <p style={{color:'var(--text-muted)',marginBottom:32}}>Test your knowledge</p>

      {!activeQuiz ? (
        <div className="quiz-list">
          {quizzes.length === 0 ? <p style={{color:'var(--text-muted)'}}>No quizzes for this course yet.</p> : quizzes.map(q => (
            <div key={q.quiz_id} className="quiz-card card">
              <div>
                <h3>{q.title}</h3>
                <p style={{fontSize:13,color:'var(--text-muted)',marginTop:4}}>
                  {q.questions?.length || 0} questions · Pass: {q.pass_score}%
                </p>
              </div>
              <button className="btn btn-primary" onClick={()=>startQuiz(q)}>Start Quiz →</button>
            </div>
          ))}
        </div>
      ) : result ? (
        <div className="quiz-result card">
          <div className={`result-score ${result.passed?'passed':'failed'}`}>{result.score}%</div>
          <h2>{result.passed ? '🎉 Passed!' : '😔 Try Again'}</h2>
          <p style={{color:'var(--text-muted)',margin:'8px 0 24px'}}>
            {result.correct} / {result.total} correct · Pass score: {activeQuiz.pass_score}%
          </p>
          <div style={{display:'flex',gap:12,justifyContent:'center'}}>
            <button className="btn btn-outline" onClick={()=>startQuiz(activeQuiz)}>Retry</button>
            <button className="btn btn-primary" onClick={()=>setActiveQuiz(null)}>Back to Quizzes</button>
          </div>
        </div>
      ) : (
        <div className="quiz-active">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24}}>
            <h2>{activeQuiz.title}</h2>
            <button className="btn btn-outline btn-sm" onClick={()=>setActiveQuiz(null)}>✕ Exit</button>
          </div>
          {activeQuiz.questions.map((q, qi) => (
            <div key={qi} className="question-card card">
              <h4 style={{marginBottom:16}}>Q{qi+1}. {q.q}</h4>
              <div className="options-grid">
                {q.opts.map((opt, ai) => (
                  <button key={ai}
                    className={`option-btn ${answers[qi]===ai?'selected':''}`}
                    onClick={()=>handleAnswer(qi,ai)}>
                    <span className="option-letter">{String.fromCharCode(65+ai)}</span>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button className="btn btn-primary" style={{marginTop:24}} onClick={submitQuiz}
            disabled={Object.keys(answers).length < activeQuiz.questions.length}>
            Submit Quiz →
          </button>
        </div>
      )}
    </div>
  );
}
