import React, { createContext, useContext, useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';

const AppContext = createContext(null);

// Subject themes
const SUBJECT_THEMES = {
  math: {
    primary: '#00d4ff',
    secondary: '#0077ff',
    accent: '#7c3aed',
    gradient: 'linear-gradient(135deg, #0077ff 0%, #00d4ff 100%)',
    icon: '∑',
    label: 'Mathematics',
  },
};

export function AppProvider({ children }) {
  // Persist sessionId to localStorage so uploads survive page reloads
  const [sessionId] = useState(() => {
    try {
      let savedSessionId = localStorage.getItem('exam-helper-session-id');
      if (!savedSessionId) {
        savedSessionId = uuidv4();
        localStorage.setItem('exam-helper-session-id', savedSessionId);
      }
      console.log('Using sessionId:', savedSessionId);
      return savedSessionId;
    } catch {
      const newId = uuidv4();
      console.log('Failed to read localStorage, using new sessionId:', newId);
      return newId;
    }
  });
  const [subjects, setSubjects] = useState(() => {
    try {
      const saved = localStorage.getItem('exam-helper-subjects');
      return saved ? JSON.parse(saved) : [{ name: 'Mathematics', key: 'math', docs: [] }];
    } catch {
      return [{ name: 'Mathematics', key: 'math', docs: [] }];
    }
  });
  const [currentSubject, setCurrentSubject] = useState(() => {
    try {
      const saved = localStorage.getItem('exam-helper-current-subject');
      return saved || 'Mathematics';
    } catch {
      return 'Mathematics';
    }
  });
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [flashcards, setFlashcards] = useState(() => {
    try {
      const saved = localStorage.getItem('exam-helper-flashcards');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [quickRef, setQuickRef] = useState(() => {
    try {
      const saved = localStorage.getItem('exam-helper-quick-ref');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [examModeData, setExamModeData] = useState(null);
  const [timetable, setTimetable] = useState(null);
  const [activePage, setActivePage] = useState('dashboard');
  const [isExamMode, setIsExamMode] = useState(false);
  const [examTime, setExamTime] = useState(null);

  // Get current subject object
  const currentSubjectObj = subjects.find(s => s.name === currentSubject) || subjects[0];
  const theme = SUBJECT_THEMES[currentSubjectObj?.key] || SUBJECT_THEMES.math;

  // Persist subjects to localStorage
  React.useEffect(() => {
    localStorage.setItem('exam-helper-subjects', JSON.stringify(subjects));
  }, [subjects]);

  React.useEffect(() => {
    localStorage.setItem('exam-helper-current-subject', currentSubject);
    const subject = subjects.find(s => s.name === currentSubject);
    setUploadedDocs(subject?.docs || []);
  }, [currentSubject, subjects]);

  // Persist flashcards to localStorage whenever they change
  React.useEffect(() => {
    localStorage.setItem('exam-helper-flashcards', JSON.stringify(flashcards));
  }, [flashcards]);

  // Persist quickRef to localStorage whenever it changes
  React.useEffect(() => {
    if (quickRef) {
      localStorage.setItem('exam-helper-quick-ref', JSON.stringify(quickRef));
    }
  }, [quickRef]);

  const selectSubject = useCallback((subjectName) => {
    setCurrentSubject(subjectName);
  }, []);

  const addSubject = useCallback((subjectName) => {
    const colorOptions = [
      { primary: '#00ff88', secondary: '#00cc66', gradient: 'linear-gradient(135deg, #00cc66 0%, #00ff88 100%)' },
      { primary: '#f59e0b', secondary: '#d97706', gradient: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)' },
      { primary: '#ec4899', secondary: '#db2777', gradient: 'linear-gradient(135deg, #db2777 0%, #ec4899 100%)' },
      { primary: '#84cc16', secondary: '#65a30d', gradient: 'linear-gradient(135deg, #65a30d 0%, #84cc16 100%)' },
      { primary: '#f97316', secondary: '#ea580c', gradient: 'linear-gradient(135deg, #ea580c 0%, #f97316 100%)' },
      { primary: '#06b6d4', secondary: '#0891b2', gradient: 'linear-gradient(135deg, #0891b2 0%, #06b6d4 100%)' },
    ];

    const key = subjectName.toLowerCase().replace(/\s+/g, '-');
    const colors = colorOptions[subjects.length % colorOptions.length];
    const newTheme = { label: subjectName, icon: '📚', ...colors };
    SUBJECT_THEMES[key] = newTheme;

    const newSubject = { name: subjectName, key, docs: [] };
    setSubjects(prev => [...prev, newSubject]);
    setCurrentSubject(subjectName);
  }, [subjects.length]);

  const removeSubject = useCallback((subjectName) => {
    setSubjects(prev => prev.filter(s => s.name !== subjectName));
    if (currentSubject === subjectName) {
      const remaining = subjects.filter(s => s.name !== subjectName);
      if (remaining.length > 0) {
        setCurrentSubject(remaining[0].name);
      }
    }
  }, [currentSubject, subjects]);

  const addDocToSubject = useCallback((subjectName, doc) => {
    setSubjects(prev => prev.map(s =>
      s.name === subjectName ? { ...s, docs: [...(s.docs || []), doc] } : s
    ));
  }, []);

  const removeDocFromSubject = useCallback((subjectName, docId) => {
    setSubjects(prev => prev.map(s =>
      s.name === subjectName ? { ...s, docs: (s.docs || []).filter(d => d._id !== docId && d.id !== docId) } : s
    ));
  }, []);

  // Update subject docs array (syncs with backend after reload)
  const updateSubjectDocs = useCallback((subjectName, docs) => {
    setSubjects(prev => prev.map(s =>
      s.name === subjectName ? { ...s, docs: docs } : s
    ));
  }, []);

  // Clear extracted data (flashcards, quickRef, examModeData) when document is deleted
  const clearExtractionCaches = useCallback(() => {
    setFlashcards([]);
    setQuickRef(null);
    setExamModeData(null);
    localStorage.removeItem('exam-helper-flashcards');
    localStorage.removeItem('exam-helper-quick-ref');
  }, []);

  const clearSession = () => {
    localStorage.removeItem('exam-helper-session-id');
    localStorage.removeItem('exam-helper-subjects');
    localStorage.removeItem('exam-helper-current-subject');
    localStorage.removeItem('exam-helper-flashcards');
    localStorage.removeItem('exam-helper-quick-ref');
    window.location.reload();
  };

  return (
    <AppContext.Provider value={{
      sessionId,
      subjects,
      currentSubject,
      selectSubject,
      addSubject,
      removeSubject,
      addDocToSubject,
      removeDocFromSubject,
      updateSubjectDocs,
      clearExtractionCaches,
      theme,
      uploadedDocs,
      setUploadedDocs,
      flashcards,
      setFlashcards,
      quickRef,
      setQuickRef,
      examModeData,
      setExamModeData,
      timetable,
      setTimetable,
      activePage,
      setActivePage,
      isExamMode,
      setIsExamMode,
      examTime,
      setExamTime,
      SUBJECT_THEMES,
      clearSession,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
