import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import CourseCard from '../components/Course/CourseCard';
import './Courses.css';

const CATEGORIES = ['All', 'Web Development', 'Data Science', 'Mobile Dev', 'DevOps', 'Design', 'Cybersecurity'];

export default function Courses() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [pageState, setPageState] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const fetchCourses = useCallback(async (ps = null) => {
    setLoading(true);
    try {
      let res;
      if (search.trim()) {
        res = await api.get(`/courses/search?q=${encodeURIComponent(search)}`);
        setCourses(res.data.courses || []);
        setHasMore(false);
      } else {
        const cat = category !== 'All' ? `&category=${encodeURIComponent(category)}` : '';
        const pq = ps ? `&page_state=${ps}` : '';
        res = await api.get(`/courses?page_size=12${cat}${pq}`);
        setCourses(prev => ps ? [...prev, ...(res.data.courses || [])] : (res.data.courses || []));
        setPageState(res.data.page_state);
        setHasMore(!!res.data.page_state);
      }
    } catch { setCourses([]); } finally { setLoading(false); }
  }, [search, category]);

  useEffect(() => { setPageState(null); fetchCourses(null); }, [category]);

  useEffect(() => {
    const t = setTimeout(() => { if (search !== '') fetchCourses(null); }, 500);
    return () => clearTimeout(t);
  }, [search]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchCourses(null);
  };

  return (
    <div className="courses-page container" style={{ paddingTop: 40, paddingBottom: 60 }}>
      <h1 style={{ marginBottom: 8 }}>All Courses</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>
        Powered by Cassandra — query-driven, schema-optimized
      </p>

      {/* Search */}
      <form onSubmit={handleSearch} className="search-bar">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search courses..." />
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      {/* Category tabs */}
      <div className="cat-tabs">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => { setCategory(c); setSearch(''); }}
            className={`cat-tab ${category === c ? 'active' : ''}`}>{c}</button>
        ))}
      </div>

      {loading && !courses.length ? (
        <div className="page-center"><div className="spinner" /></div>
      ) : courses.length === 0 ? (
        <div className="page-center" style={{ flexDirection: 'column', gap: 12 }}>
          <span style={{ fontSize: 48 }}>🔍</span>
          <p style={{ color: 'var(--text-muted)' }}>No courses found</p>
        </div>
      ) : (
        <>
          <div className="grid-4">{courses.map(c => <CourseCard key={c.course_id} course={c} />)}</div>
          {hasMore && (
            <div style={{ textAlign: 'center', marginTop: 32 }}>
              <button className="btn btn-outline" onClick={() => fetchCourses(pageState)} disabled={loading}>
                {loading ? 'Loading...' : 'Load More'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
