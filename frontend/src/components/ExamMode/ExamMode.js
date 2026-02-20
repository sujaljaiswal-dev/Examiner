import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import './ExamMode.css';

function useCountdown(targetTime) {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    if (!targetTime) return;
    const update = () => {
      const diff = new Date(targetTime) - Date.now();
      if (diff <= 0) { setTimeLeft({ h: 0, m: 0, s: 0, expired: true }); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft({ h, m, s, expired: false });
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [targetTime]);

  return timeLeft;
}

export default function ExamMode() {
  const { sessionId, isExamMode, setIsExamMode, examTime, setExamTime, examModeData, setExamModeData, uploadedDocs } = useApp();
  const [loading, setLoading] = useState(false);
  const [localTime, setLocalTime] = useState('');

  const timeLeft = useCountdown(examTime);

  const activate = async () => {
    if (!uploadedDocs.length) { alert('Upload PDFs first!'); return; }
    setLoading(true);
    try {
      const target = localTime ? new Date(localTime).getTime() : Date.now() + 24 * 3600 * 1000;
      setExamTime(target);

      const res = await fetch(`/api/ai/exam-mode/${sessionId}`, { method: 'POST' });
      const data = await res.json();
      setExamModeData(data);
      setIsExamMode(true);
    } catch (err) {
      alert('Error: ' + err.message);
    }
    setLoading(false);
  };

  const deactivate = () => {
    setIsExamMode(false);
    setExamModeData(null);
    setExamTime(null);
  };

  if (!isExamMode) {
    return (
      <div className="exam-mode-page">
        <div className="exam-mode-inactive">
          <div className="exam-mode-icon">🔥</div>
          <h1>Last 24 Hours Mode</h1>
          <p>
            Strips everything down to the absolute must-know content from your uploaded material.
            No filler, no low-priority topics — just the pure exam essentials with a countdown timer.
          </p>

          <div className="exam-time-input">
            <label>When is your exam? (optional)</label>
            <input
              type="datetime-local"
              className="time-picker"
              value={localTime}
              onChange={e => setLocalTime(e.target.value)}
            />
          </div>

          <button
            className="btn-activate-exam"
            onClick={activate}
            disabled={loading || !uploadedDocs.length}
          >
            {loading ? <span className="loading-spinner" style={{ borderTopColor: 'white' }} /> : '🔥'}
            {loading ? 'Analyzing material...' : 'Activate Last 24h Mode'}
          </button>

          {!uploadedDocs.length && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              ↑ Upload your study PDFs first
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="exam-mode-page">
      <div className="exam-mode-active">
        {/* Top bar with countdown */}
        <div className="exam-mode-topbar">
          <div className="exam-mode-title">
            <span className="exam-fire">🔥</span>
            <h2>EXAM MODE ACTIVE</h2>
          </div>

          {timeLeft && (
            <div className="countdown-timer">
              <div className="countdown-unit">
                <span className="countdown-value">{String(timeLeft.h).padStart(2, '0')}</span>
                <span className="countdown-label">hrs</span>
              </div>
              <span className="countdown-sep">:</span>
              <div className="countdown-unit">
                <span className="countdown-value">{String(timeLeft.m).padStart(2, '0')}</span>
                <span className="countdown-label">min</span>
              </div>
              <span className="countdown-sep">:</span>
              <div className="countdown-unit">
                <span className="countdown-value">{String(timeLeft.s).padStart(2, '0')}</span>
                <span className="countdown-label">sec</span>
              </div>
            </div>
          )}

          <button className="exam-exit-btn" onClick={deactivate}>✕ Exit Exam Mode</button>
        </div>

        {!examModeData ? (
          <div className="exam-loading">
            <span className="loading-spinner" style={{ width: 36, height: 36, borderTopColor: '#ef4444' }} />
            <span>AI is finding the most critical content...</span>
          </div>
        ) : (
          <>
            {/* Must-know topics */}
            {examModeData.mustKnow?.length > 0 && (
              <div className="exam-section">
                <div className="exam-section-header">
                  <span>🎯</span>
                  <h3>Must Know ({examModeData.mustKnow.length} topics)</h3>
                </div>
                <div className="exam-items">
                  {examModeData.mustKnow.map((item, i) => (
                    <div key={i} className="must-know-item">
                      <div className="must-know-topic">{item.topic}</div>
                      <div className="must-know-content">{item.content}</div>
                      {item.whyImportant && (
                        <div className="must-know-why">💡 {item.whyImportant}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Key formulas */}
            {examModeData.keyFormulas?.length > 0 && (
              <div className="exam-section">
                <div className="exam-section-header">
                  <span>∑</span>
                  <h3>Key Formulas to Memorize</h3>
                </div>
                <div className="quick-list">
                  {examModeData.keyFormulas.map((f, i) => (
                    <div key={i} className="quick-list-item"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                      {f}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Likely exam topics */}
            {examModeData.likelyExamTopics?.length > 0 && (
              <div className="exam-section">
                <div className="exam-section-header">
                  <span>📋</span>
                  <h3>Likely Exam Topics</h3>
                </div>
                <div className="quick-list">
                  {examModeData.likelyExamTopics.map((t, i) => (
                    <div key={i} className="quick-list-item">{t}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick facts */}
            {examModeData.quickFacts?.length > 0 && (
              <div className="exam-section">
                <div className="exam-section-header">
                  <span>⚡</span>
                  <h3>Quick Facts</h3>
                </div>
                <div className="quick-list">
                  {examModeData.quickFacts.map((f, i) => (
                    <div key={i} className="quick-list-item">{f}</div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
