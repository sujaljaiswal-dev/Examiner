import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import './Sidebar.css';

const NAV_ITEMS = [
  { id: 'dashboard', icon: '⊞', label: 'Dashboard' },
  { id: 'flashcards', icon: '◫', label: 'Flashcards' },
  { id: 'reference', icon: '⊟', label: 'Quick Reference' },
  { id: 'chatbot', icon: '◉', label: 'AI Tutor' },
  { id: 'timetable', icon: '📅', label: 'Timetable' },
];

export default function Sidebar() {
  const { activePage, setActivePage, currentSubject, theme, isExamMode } = useApp();
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className={`sidebar ${expanded ? 'expanded' : ''}`}>
      <div className="sidebar-logo" title="Exam Helper">
        E
      </div>

      {currentSubject && (
        <>
          <div className="sidebar-subject-badge">
            <div
              className="subject-chip"
              style={{ background: `${theme.primary}18`, color: theme.primary, border: `1px solid ${theme.primary}30` }}
            >
              <span className="subject-icon">{theme.icon}</span>
              {expanded && <span style={{ fontSize: 11 }}>{currentSubject}</span>}
            </div>
          </div>
          <div className="sidebar-divider" />
        </>
      )}

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(item => (
          <div
            key={item.id}
            className={`sidebar-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => setActivePage(item.id)}
            title={!expanded ? item.label : ''}
            style={activePage === item.id ? { '--accent': theme.primary } : {}}
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span className="sidebar-label">{item.label}</span>
          </div>
        ))}

        <div className="sidebar-divider" />

        <div
          className={`sidebar-item exam-mode ${isExamMode ? 'active' : ''}`}
          onClick={() => setActivePage('exammode')}
          title={!expanded ? 'Last 24h Mode' : ''}
        >
          <span className="sidebar-icon">🔥</span>
          <span className="sidebar-label">Last 24h Mode</span>
        </div>
      </nav>

      <button className="sidebar-toggle" onClick={() => setExpanded(e => !e)}>
        {expanded ? '←' : '→'}
      </button>
    </aside>
  );
}
