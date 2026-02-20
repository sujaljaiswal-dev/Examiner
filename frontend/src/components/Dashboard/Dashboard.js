import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import './Dashboard.css';

export default function Dashboard() {
  const {
    sessionId,
    subjects,
    currentSubject,
    selectSubject,
    addSubject,
    removeSubject,
    addDocToSubject,
    removeDocFromSubject,
    theme,
    uploadedDocs,
    setUploadedDocs,
    flashcards,
    setActivePage,
    clearExtractionCaches,
    updateSubjectDocs
  } = useApp();

  const [isDragOver, setIsDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const fileRef = useRef();

  // Fetch documents from backend to get their IDs
  useEffect(() => {
    const syncDocumentsFromBackend = async () => {
      try {
        const res = await fetch(`/api/upload/${sessionId}`);
        if (!res.ok) return;
        const data = await res.json();

        // Always update with backend data (even if empty) to clear old stale docs
        const documents = data.documents || [];
        setUploadedDocs(documents);

        // Also update the subject's docs count to keep subject tabs in sync
        if (documents.length > 0 && currentSubject) {
          updateSubjectDocs(currentSubject, documents);
        }

        console.log('Synced documents from backend:', documents.length, 'documents');

      } catch (err) {
        console.error('Error syncing documents:', err.message);
      }
    };

    if (sessionId) {
      syncDocumentsFromBackend();
    }
  }, [sessionId, setUploadedDocs, currentSubject, updateSubjectDocs]);

  // Monitor uploadedDocs changes
  useEffect(() => {
    console.log('uploadedDocs changed:', uploadedDocs.length, 'documents');
  }, [uploadedDocs]);

  const handleAddSubject = () => {
    if (newSubjectName.trim()) {
      addSubject(newSubjectName.trim());
      setNewSubjectName('');
      setShowAddSubject(false);
    }
  };

  const handleFiles = async (files) => {
    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf');
    if (!pdfFiles.length) return;

    setUploading(true);
    setUploadProgress(10);
    setUploadStatus(`Processing ${pdfFiles.length} file(s)...`);

    try {
      const formData = new FormData();
      pdfFiles.forEach(f => formData.append('pdfs', f));
      formData.append('sessionId', sessionId);
      formData.append('subject', currentSubject);

      setUploadProgress(40);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      console.log('Upload response:', data);

      setUploadProgress(80);

      // Fetch fresh documents from backend to get complete data with _id
      const docsRes = await fetch(`/api/upload/${sessionId}`);
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        setUploadedDocs(docsData.documents || []);
        // Also update subject's docs to keep tabs in sync
        if (currentSubject) {
          updateSubjectDocs(currentSubject, docsData.documents || []);
        }
        console.log('Refreshed documents after upload:', docsData.documents);
      }

      setUploadProgress(100);
      setUploadStatus(`✓ ${data.files?.length || 0} file(s) added`);

      setTimeout(() => { setUploading(false); setUploadProgress(0); }, 2000);
    } catch (err) {
      setUploadStatus('Upload failed: ' + err.message);
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId, docName) => {
    console.log('handleDeleteDoc called with:', { docId, docName });
    if (!docId) {
      alert('Document ID not found. Please reload and try again.');
      return;
    }
    try {
      const res = await fetch(`/api/upload/${sessionId}/${docId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (!res.ok) {
        alert(`Error deleting ${docName}: ${data.error}`);
        return;
      }

      console.log(`✅ Document deleted from backend: ${docName}`);
      console.log(`📊 Remaining documents:`, data.remainingDocuments);
      console.log(`🗑️ Cache cleared:`, data.cacheCleared);

      // Clear all frontend caches
      clearExtractionCaches();
      console.log('✅ Frontend caches cleared');

      // Reload documents from backend to get fresh list
      const docsRes = await fetch(`/api/upload/${sessionId}`);
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        console.log('Fresh documents after deletion:', docsData.documents);
        setUploadedDocs(docsData.documents || []);
        // Also update subject's docs to keep tabs in sync
        if (currentSubject) {
          updateSubjectDocs(currentSubject, docsData.documents || []);
        }
      }

      removeDocFromSubject(currentSubject, docId);
      alert(`✅ ${docName} deleted successfully. All related data has been removed.`);
      console.log(`Document deleted: ${docName}`);
    } catch (err) {
      alert(`Failed to delete ${docName}: ${err.message}`);
      console.error('Delete error:', err);
    }
  };

  const accentStyle = { color: theme.primary };
  const accentBg = { background: `${theme.primary}18`, border: `1px solid ${theme.primary}30` };

  const currentSubjectObj = subjects.find(s => s.name === currentSubject);
  // Always use uploadedDocs from backend (never fall back to localStorage)
  const currentDocs = uploadedDocs || [];

  return (
    <div className="dashboard">
      {/* Subject Tabs */}
      <div className="subject-tabs">
        <div className="tabs-container">
          {subjects.map(subject => (
            <div key={subject.name} className="subject-tab-wrapper">
              <button
                className={`subject-tab ${subject.name === currentSubject ? 'active' : ''}`}
                onClick={() => selectSubject(subject.name)}
                style={subject.name === currentSubject ? { background: theme.gradient, color: '#000' } : {}}
              >
                {subject.name}
                <span className="doc-count">{subject.docs?.length || 0}</span>
              </button>
              {subjects.length > 1 && (
                <button
                  className="remove-subject-btn"
                  onClick={() => removeSubject(subject.name)}
                  title="Remove subject"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          <button
            className="add-subject-btn"
            onClick={() => setShowAddSubject(true)}
            style={{ borderColor: theme.primary, color: theme.primary }}
          >
            + Add Subject
          </button>
        </div>
      </div>

      {/* Add Subject Modal */}
      {showAddSubject && (
        <div className="modal-overlay" onClick={() => setShowAddSubject(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>Add New Subject</h3>
            <input
              type="text"
              placeholder="Subject name (e.g., Physics, Chemistry...)"
              value={newSubjectName}
              onChange={e => setNewSubjectName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddSubject()}
              autoFocus
            />
            <div className="modal-actions">
              <button onClick={handleAddSubject} style={{ background: theme.gradient }}>
                Add Subject
              </button>
              <button onClick={() => setShowAddSubject(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="dashboard-header">
        <h1>
          <span className="glow-text">{currentSubject}</span> Study Space
        </h1>
        <p>AI-powered study assistant for {currentSubject}</p>
      </div>

      {/* Upload Zone */}
      <div
        className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
        onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={e => { e.preventDefault(); setIsDragOver(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => fileRef.current?.click()}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".pdf"
          multiple
          onChange={e => handleFiles(e.target.files)}
          style={{ display: 'none' }}
        />
        <span className="upload-icon">📄</span>
        <h3>Drop PDFs here or click to upload</h3>
        <p>Multiple files supported · All files become one unified knowledge base</p>

        {uploading && (
          <div className="upload-progress" onClick={e => e.stopPropagation()}>
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${uploadProgress}%`, background: theme.gradient }}
              />
            </div>
            <span className="upload-status">{uploadStatus}</span>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value" style={accentStyle}>{currentDocs.length}</div>
          <div className="stat-label">Documents</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={accentStyle}>{flashcards.length}</div>
          <div className="stat-label">Flashcards</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={accentStyle}>
            {flashcards.filter(f => f.status === 'got-it').length}
          </div>
          <div className="stat-label">Mastered</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={accentStyle}>
            {flashcards.filter(f => f.status === 'needs-review').length}
          </div>
          <div className="stat-label">Needs Review</div>
        </div>
      </div>

      {/* Doc list */}
      {currentDocs.length > 0 && (
        <div className="doc-list">
          <div className="doc-list-header">
            <h3>Knowledge Base ({currentDocs.length} docs)</h3>
          </div>
          {currentDocs.map((doc) => (
            <div key={doc._id || doc.id} className="doc-item">
              <div className="doc-icon">📕</div>
              <div className="doc-info">
                <span className="doc-name">{doc.name}</span>
                <span className="doc-meta">{doc.pages || 0} pages</span>
              </div>
              <button
                className="remove-doc-btn"
                onClick={() => {
                  console.log('Delete button clicked, doc object:', doc);
                  handleDeleteDoc(doc._id || doc.id, doc.name);
                }}
                title="Remove document"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      {currentDocs.length > 0 && (
        <div className="quick-actions">
          <div className="action-card" onClick={() => setActivePage('flashcards')}>
            <div className="action-card-icon" style={accentBg}>
              <span style={accentStyle}>◫</span>
            </div>
            <h3>Generate Flashcards</h3>
            <p>AI creates smart flashcards with spaced repetition from your PDFs</p>
          </div>
          <div className="action-card" onClick={() => setActivePage('reference')}>
            <div className="action-card-icon" style={{ ...accentBg, background: 'rgba(6,182,212,0.12)', borderColor: 'rgba(6,182,212,0.25)' }}>
              <span style={{ color: '#06b6d4' }}>⊟</span>
            </div>
            <h3>Quick Reference</h3>
            <p>Extract all formulas, definitions & key terms into a searchable panel</p>
          </div>
          <div className="action-card" onClick={() => setActivePage('chatbot')}>
            <div className="action-card-icon" style={{ background: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.25)' }}>
              <span style={{ color: '#22c55e' }}>◉</span>
            </div>
            <h3>AI Tutor Chat</h3>
            <p>Ask anything about your material — get exam-focused answers</p>
          </div>
          <div className="action-card" onClick={() => setActivePage('exammode')}
            style={{ border: '1px solid rgba(239,68,68,0.2)' }}
          >
            <div className="action-card-icon" style={{ background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.25)' }}>
              <span style={{ color: '#ef4444' }}>🔥</span>
            </div>
            <h3>Last 24h Mode</h3>
            <p>Strip to must-know essentials with a countdown timer</p>
          </div>
        </div>
      )}
    </div>
  );
}
