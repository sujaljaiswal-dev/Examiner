import React, { useState, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import './Flashcards.css';

const CATEGORY_COLORS = {
  formula: '#06b6d4',
  definition: '#8b5cf6',
  date: '#f59e0b',
  fact: '#22c55e',
  concept: '#ec4899',
};

export default function Flashcards() {
  const { sessionId, flashcards, setFlashcards, theme, uploadedDocs } = useApp();
  const [view, setView] = useState('study'); // 'study' | 'grid'
  const [filter, setFilter] = useState('all');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(20);

  const filteredCards = flashcards.filter(c => {
    if (filter === 'needs-review') return c.status === 'needs-review';
    if (filter === 'got-it') return c.status === 'got-it';
    if (filter === 'unreviewed') return c.status === 'unreviewed' || !c.status;
    return true;
  });

  const current = filteredCards[currentIdx];

  const generateCards = async () => {
    if (!uploadedDocs.length) {
      alert('Please upload PDFs first!');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/flashcards/generate/${sessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count }),
      });
      const data = await res.json();
      setFlashcards(data.flashcards || []);
      setCurrentIdx(0);
      setIsFlipped(false);
      setFilter('all');
    } catch (err) {
      alert('Error generating flashcards: ' + err.message);
    }
    setLoading(false);
  };

  const markCard = useCallback((status) => {
    setFlashcards(prev => prev.map(c =>
      c.id === current.id ? { ...c, status } : c
    ));
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIdx(i => {
        const next = i + 1;
        return next < filteredCards.length ? next : 0;
      });
    }, 150);
  }, [current, filteredCards.length, setFlashcards]);

  const navigate = (dir) => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIdx(i => {
        const next = i + dir;
        if (next < 0) return filteredCards.length - 1;
        if (next >= filteredCards.length) return 0;
        return next;
      });
    }, 100);
  };

  const mastered = flashcards.filter(c => c.status === 'got-it').length;
  const progress = flashcards.length ? (mastered / flashcards.length) * 100 : 0;

  return (
    <div className="flashcards-page">
      <div className="page-header">
        <div className="page-header-left">
          <h1>Flashcards</h1>
          <p>Spaced repetition learning · {flashcards.length} cards total</p>
        </div>
        <div className="page-actions">
          <select
            value={count}
            onChange={e => setCount(Number(e.target.value))}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              padding: '8px 12px',
              borderRadius: '10px',
              fontSize: 13,
            }}
          >
            {[10, 20, 30, 50].map(n => <option key={n} value={n}>{n} cards</option>)}
          </select>
          <button
            className="btn-primary"
            onClick={generateCards}
            disabled={loading}
            style={{ background: theme.gradient }}
          >
            {loading ? <span className="loading-spinner" /> : '⚡'}
            {loading ? 'Generating...' : 'Generate Cards'}
          </button>
          <button
            className="btn-ghost"
            onClick={() => setView(v => v === 'study' ? 'grid' : 'study')}
          >
            {view === 'study' ? '⊞ Grid' : '◫ Study'}
          </button>
        </div>
      </div>

      {flashcards.length > 0 && (
        <>
          <div className="filter-tabs">
            {[
              { id: 'all', label: 'All', count: flashcards.length },
              { id: 'unreviewed', label: 'New', count: flashcards.filter(c => !c.status || c.status === 'unreviewed').length },
              { id: 'needs-review', label: 'Review', count: flashcards.filter(c => c.status === 'needs-review').length },
              { id: 'got-it', label: 'Mastered', count: flashcards.filter(c => c.status === 'got-it').length },
            ].map(tab => (
              <button
                key={tab.id}
                className={`filter-tab ${filter === tab.id ? 'active' : ''}`}
                onClick={() => { setFilter(tab.id); setCurrentIdx(0); setIsFlipped(false); }}
              >
                {tab.label}
                <span className="tab-count">{tab.count}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {view === 'study' && flashcards.length > 0 ? (
        <div className="flashcard-arena">
          <div className="flashcard-progress">
            <span>{mastered}/{flashcards.length} mastered</span>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progress}%`, background: theme.gradient }}
              />
            </div>
            <span>{Math.round(progress)}%</span>
          </div>

          {current ? (
            <>
              <div className="flashcard-wrapper" onClick={() => setIsFlipped(f => !f)}>
                <div className={`flashcard ${isFlipped ? 'flipped' : ''}`}>
                  <div className="card-face card-front" style={{ borderColor: isFlipped ? 'var(--border)' : `${theme.primary}30` }}>
                    <span
                      className="card-category"
                      style={{ background: `${CATEGORY_COLORS[current.category] || theme.primary}18`, color: CATEGORY_COLORS[current.category] || theme.primary }}
                    >
                      {current.category || 'concept'}
                    </span>
                    <span
                      className={`card-difficulty difficulty-${current.difficulty}`}
                    >
                      {current.difficulty}
                    </span>
                    <div className="card-content">{current.front}</div>
                    <div className="card-flip-hint">
                      <span>↩</span> Click to reveal answer
                    </div>
                  </div>
                  <div className="card-face card-back" style={{ borderColor: `${theme.primary}30` }}>
                    <span
                      className="card-category"
                      style={{ background: `${CATEGORY_COLORS[current.category] || theme.primary}18`, color: CATEGORY_COLORS[current.category] || theme.primary }}
                    >
                      Answer
                    </span>
                    <div className="card-content">{current.back}</div>
                    {current.hint && <div className="card-hint">💡 {current.hint}</div>}
                  </div>
                </div>
              </div>

              {isFlipped && (
                <div className="card-actions animate-in">
                  <button className="card-action-btn btn-got-it" onClick={() => markCard('got-it')}>
                    ✓ Got it
                  </button>
                  <button className="card-action-btn btn-review" onClick={() => markCard('needs-review')}>
                    ↻ Review later
                  </button>
                </div>
              )}

              <div className="card-nav">
                <button className="nav-btn" onClick={() => navigate(-1)}>←</button>
                <span className="card-counter">{currentIdx + 1} / {filteredCards.length}</span>
                <button className="nav-btn" onClick={() => navigate(1)}>→</button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">🎉</div>
              <h3>All cards reviewed!</h3>
              <p>Switch to "Review" filter to practice the ones you missed</p>
            </div>
          )}
        </div>
      ) : view === 'grid' && flashcards.length > 0 ? (
        <div className="flashcards-grid">
          {filteredCards.map(card => (
            <div key={card.id} className="grid-card" onClick={() => { setView('study'); setCurrentIdx(filteredCards.indexOf(card)); }}>
              <div className={`grid-card-status status-${card.status || 'unreviewed'}`} />
              <div className="grid-card-front">{card.front}</div>
              <div className="grid-card-back">{card.back?.slice(0, 80)}...</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-state-icon">◫</div>
          <h3>No flashcards yet</h3>
          <p>Upload your PDFs and click Generate Cards to create AI-powered flashcards</p>
        </div>
      )}
    </div>
  );
}
