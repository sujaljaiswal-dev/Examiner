import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import './ExamTimetable.css';

export default function ExamTimetable() {
    const { sessionId, theme } = useApp();
    const [view, setView] = useState('calendar'); // 'calendar', 'list', 'upload'
    const [timetables, setTimetables] = useState([]); // Array of timetables
    const [selectedTimetableId, setSelectedTimetableId] = useState(null); // Currently selected timetable
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Form states
    const [batch, setBatch] = useState('');
    const [className, setClassName] = useState('');
    const [division, setDivision] = useState('A');
    const [department, setDepartment] = useState('');
    const [semester, setSemester] = useState('');
    const [examSession, setExamSession] = useState('');
    const [file, setFile] = useState(null);

    // Get current timetable based on selection
    const timetable = timetables.find(t => t._id === selectedTimetableId) || null;

    // Load timetables on mount
    useEffect(() => {
        const loadTimetables = async () => {
            if (!sessionId) return;

            setLoading(true);
            try {
                const res = await fetch(`/api/timetable/${sessionId}`);
                const data = await res.json();
                const allTimetables = data.timetables || [];
                setTimetables(allTimetables);
                
                // Select first timetable if available
                if (allTimetables.length > 0) {
                    setSelectedTimetableId(allTimetables[0]._id);
                }
            } catch (err) {
                console.error('Error loading timetables:', err.message);
            }
            setLoading(false);
        };

        loadTimetables();
    }, [sessionId]);

    const handleFileUpload = async (e) => {
        e.preventDefault();
        if (!file || !batch || !className) {
            alert('Please fill in all required fields and select a file');
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('timetable', file);
            formData.append('sessionId', sessionId);
            formData.append('batch', batch);
            formData.append('class', className);
            formData.append('division', division);
            formData.append('department', department);
            formData.append('semester', semester);
            formData.append('examSession', examSession);

            const res = await fetch(`/api/timetable/upload/${sessionId}`, {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();

            if (!res.ok) {
                alert(`Error: ${data.error}`);
                return;
            }

            // Add new timetable to list
            setTimetables([...timetables, data.data]);
            setSelectedTimetableId(data.data._id);
            setFile(null);
            setBatch('');
            setClassName('');
            setDivision('A');
            setDepartment('');
            setSemester('');
            setExamSession('');
            setView('calendar');
            alert(`✅ Timetable loaded: ${data.data.totalExams} exams, ${data.data.totalPracticals} practicals`);
        } catch (err) {
            alert('Upload failed: ' + err.message);
        }
        setUploading(false);
    };

    const handleDeleteTimetable = async () => {
        if (!selectedTimetableId) return;
        
        const confirmDelete = window.confirm('🗑️ Are you sure you want to delete this timetable? This action cannot be undone.');
        if (!confirmDelete) return;

        try {
            const res = await fetch(`/api/timetable/${sessionId}/${selectedTimetableId}`, {
                method: 'DELETE',
            });

            const data = await res.json();

            if (!res.ok) {
                alert(`Error: ${data.error}`);
                return;
            }

            // Update timetables list
            const updatedTimetables = data.timetables || [];
            setTimetables(updatedTimetables);

            // Select first remaining timetable or null
            if (updatedTimetables.length > 0) {
                setSelectedTimetableId(updatedTimetables[0]._id);
            } else {
                setSelectedTimetableId(null);
            }

            alert('✅ Timetable deleted successfully');
        } catch (err) {
            alert('Delete failed: ' + err.message);
        }
    };

    const filteredExams = useMemo(() => {
        if (!timetable) return [];
        return [...timetable.exams].sort((a, b) => new Date(a.examDate) - new Date(b.examDate));
    }, [timetable]);

    const filteredPracticals = useMemo(() => {
        if (!timetable) return [];
        return [...timetable.practicals].sort((a, b) => new Date(a.practicalDate) - new Date(b.practicalDate));
    }, [timetable]);

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    };

    const getDaysUntil = (dateString) => {
        const date = new Date(dateString);
        const today = new Date();
        const diff = date - today;
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        return days;
    };

    const getUrgencyColor = (days) => {
        if (days < 0) return '#888';
        if (days <= 3) return '#ef4444';
        if (days <= 7) return '#f59e0b';
        return '#10b981';
    };

    if (!sessionId) {
        return <div className="timetable-page error">Session not found</div>;
    }

    return (
        <div className="timetable-page">
            {/* Header */}
            <div className="page-header">
                <div className="page-header-left">
                    <h1>📅 Exam Timetable</h1>
                    <p>Manage your exam schedule and practical dates</p>
                </div>
                <div className="page-actions">
                    {timetable && (
                        <div className="timetable-info">
                            <span>📚 {timetable.batch} - {timetable.class}-{timetable.division}</span>
                        </div>
                    )}
                    <button
                        className={`view-btn ${view === 'upload' ? 'active' : ''}`}
                        onClick={() => setView('upload')}
                        style={{ borderColor: theme.primary }}
                    >
                        📤 Upload Timetable
                    </button>
                </div>
            </div>

            {/* Upload View */}
            {view === 'upload' && (
                <div className="timetable-upload-section">
                    <div className="upload-card">
                        <h3>Upload Exam Timetable</h3>
                        <form onSubmit={handleFileUpload}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Batch *</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., 2024-2025"
                                        value={batch}
                                        onChange={(e) => setBatch(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Class/Year *</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., B.Tech 2nd Year"
                                        value={className}
                                        onChange={(e) => setClassName(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Division</label>
                                    <select value={division} onChange={(e) => setDivision(e.target.value)}>
                                        {['A', 'B', 'C', 'D', 'E', 'F'].map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Department</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., Computer Science"
                                        value={department}
                                        onChange={(e) => setDepartment(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Semester</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., 3rd Semester"
                                        value={semester}
                                        onChange={(e) => setSemester(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Exam Session</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., Winter 2025"
                                        value={examSession}
                                        onChange={(e) => setExamSession(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-group full-width">
                                <label>Timetable File (PDF, JPG, PNG or Text) *</label>
                                <div className="file-input-wrapper">
                                    <input
                                        type="file"
                                        accept=".pdf,.txt,.jpg,.jpeg,.png"
                                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                                        required
                                    />
                                    <span>{file?.name || 'Choose a file...'}</span>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn-primary"
                                disabled={uploading}
                                style={{ background: theme.gradient }}
                            >
                                {uploading ? '⏳ Parsing...' : '🚀 Upload & Parse'}
                            </button>
                        </form>
                    </div>

                    {timetable && (
                        <div className="current-timetable-info">
                            <h4>Current Timetable</h4>
                            <p>📊 {timetable.totalExams} exams | 🛠️ {timetable.totalPracticals} practicals</p>
                            <button
                                onClick={async () => {
                                    if (window.confirm('Delete current timetable?')) {
                                        await fetch(`/api/timetable/${sessionId}`, { method: 'DELETE' });
                                        setTimetable(null);
                                        alert('Timetable deleted');
                                    }
                                }}
                                className="btn-danger"
                            >
                                🗑️ Delete
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* No Timetable State */}
            {!timetable && view !== 'upload' && (
                <div className="no-timetable">
                    <div className="empty-state-icon">📅</div>
                    <h3>No timetable uploaded yet</h3>
                    <p>Upload your exam timetable to get started</p>
                    <button
                        onClick={() => setView('upload')}
                        className="btn-primary"
                        style={{ background: theme.gradient }}
                    >
                        Upload Timetable
                    </button>
                </div>
            )}

            {/* Timetable Selector (shown when timetables exist) */}
            {timetables.length > 0 && view !== 'upload' && (
                <div className="timetable-selector">
                    <div className="selector-group">
                        <label>📚 Select Timetable:</label>
                        <select
                            value={selectedTimetableId || ''}
                            onChange={(e) => setSelectedTimetableId(e.target.value)}
                            className="timetable-select"
                        >
                            {timetables.map((tt) => (
                                <option key={tt._id} value={tt._id}>
                                    {tt.batch} - {tt.class}-{tt.division} ({tt.examSession || 'No session'}) - {tt.exams.length} exams
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="selector-tabs">
                        <button
                            className={`tab-btn ${view === 'calendar' ? 'active' : ''}`}
                            onClick={() => setView('calendar')}
                        >
                            📆 Calendar
                        </button>
                        <button
                            className={`tab-btn ${view === 'list' ? 'active' : ''}`}
                            onClick={() => setView('list')}
                        >
                            📋 List
                        </button>
                        <button
                            className="tab-btn delete-btn"
                            onClick={handleDeleteTimetable}
                            title="Delete this timetable"
                        >
                            🗑️ Delete
                        </button>
                    </div>
                </div>
            )}

            {/* Calendar View */}
            {timetable && view === 'calendar' && (
                <div className="timetable-calendar">
                    {/* Exams */}
                    {filteredExams.length > 0 && (
                        <div className="calendar-section">
                            <h3>📝 Exams ({filteredExams.length})</h3>
                            <div className="events-grid">
                                {filteredExams.map((exam, idx) => {
                                    const days = getDaysUntil(exam.examDate);
                                    return (
                                        <div
                                            key={idx}
                                            className="event-card exam-card"
                                            style={{ borderLeftColor: getUrgencyColor(days) }}
                                        >
                                            <div className="event-date">
                                                {formatDate(exam.examDate)}
                                                <span className="days-badge" style={{ background: getUrgencyColor(days) }}>
                                                    {days < 0 ? 'Completed' : days === 0 ? 'Today' : `${days}d`}
                                                </span>
                                            </div>
                                            <div className="event-title">{exam.subjectName}</div>
                                            {exam.subjectCode && <div className="event-code">{exam.subjectCode}</div>}
                                            {exam.examTime && <div className="event-time">⏰ {exam.examTime}</div>}
                                            {exam.duration && <div className="event-duration">⌛ {exam.duration}</div>}
                                            <div className="event-type" style={{ background: `${theme.primary}20`, color: theme.primary }}>
                                                {exam.examType}
                                            </div>
                                            {exam.room && <div className="event-room">🚪 {exam.room}</div>}
                                            {exam.building && <div className="event-building">🏢 {exam.building}</div>}
                                            {exam.notes && <div className="event-notes">📌 {exam.notes}</div>}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Practicals */}
                    {filteredPracticals.length > 0 && (
                        <div className="calendar-section">
                            <h3>🛠️ Practicals ({filteredPracticals.length})</h3>
                            <div className="events-grid">
                                {filteredPracticals.map((practical, idx) => {
                                    const days = getDaysUntil(practical.practicalDate);
                                    return (
                                        <div
                                            key={idx}
                                            className="event-card practical-card"
                                            style={{ borderLeftColor: getUrgencyColor(days) }}
                                        >
                                            <div className="event-date">
                                                {formatDate(practical.practicalDate)}
                                                <span className="days-badge" style={{ background: getUrgencyColor(days) }}>
                                                    {days < 0 ? 'Completed' : days === 0 ? 'Today' : `${days}d`}
                                                </span>
                                            </div>
                                            <div className="event-title">{practical.subjectName}</div>
                                            {practical.startTime && (
                                                <div className="event-time">⏰ {practical.startTime} - {practical.endTime}</div>
                                            )}
                                            {practical.batchGroup && <div className="event-batch">👥 Batch: {practical.batchGroup}</div>}
                                            {practical.location && <div className="event-location">📍 {practical.location}</div>}
                                            {practical.notes && <div className="event-notes">📌 {practical.notes}</div>}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {filteredExams.length === 0 && filteredPracticals.length === 0 && (
                        <div className="no-events">No events matching your filters</div>
                    )}
                </div>
            )}

            {/* List View */}
            {timetable && view === 'list' && (
                <div className="timetable-list">
                    {/* Combined sorted schedule */}
                    <div className="combined-schedule">
                        <h3>🗓️ Complete Schedule</h3>
                        <div className="schedule-table">
                            <div className="table-header">
                                <div className="col-date">Date</div>
                                <div className="col-type">Type</div>
                                <div className="col-subject">Subject</div>
                                <div className="col-time">Time</div>
                                <div className="col-location">Location</div>
                            </div>
                            <div className="table-body">
                                {[
                                    ...filteredExams.map(e => ({
                                        date: e.examDate,
                                        type: 'Exam',
                                        subject: e.subjectName,
                                        code: e.subjectCode,
                                        time: e.examTime,
                                        location: e.room || e.building,
                                        examType: e.examType,
                                    })),
                                    ...filteredPracticals.map(p => ({
                                        date: p.practicalDate,
                                        type: 'Practical',
                                        subject: p.subjectName,
                                        time: p.startTime ? `${p.startTime} - ${p.endTime}` : '',
                                        location: p.location || p.batchGroup,
                                    })),
                                ]
                                    .sort((a, b) => new Date(a.date) - new Date(b.date))
                                    .map((item, idx) => (
                                        <div key={idx} className="table-row">
                                            <div className="col-date">{formatDate(item.date)}</div>
                                            <div className="col-type">
                                                <span
                                                    className="type-badge"
                                                    style={{
                                                        background: item.type === 'Exam' ? '#06b6d420' : '#8b5cf620',
                                                        color: item.type === 'Exam' ? '#06b6d4' : '#8b5cf6',
                                                    }}
                                                >
                                                    {item.type}
                                                </span>
                                            </div>
                                            <div className="col-subject">
                                                {item.subject}
                                                {item.code && <span className="subject-code"> ({item.code})</span>}
                                            </div>
                                            <div className="col-time">{item.time || '-'}</div>
                                            <div className="col-location">{item.location || '-'}</div>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
