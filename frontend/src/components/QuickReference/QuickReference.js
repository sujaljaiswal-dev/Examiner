import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import './QuickReference.css';

const CATEGORY_LABELS = {
  formulas: { label: 'Formulas', icon: '∑', color: '#06b6d4' },
  definitions: { label: 'Definitions', icon: '📖', color: '#8b5cf6' },
  dates: { label: 'Dates & Events', icon: '📅', color: '#f59e0b' },
  concepts: { label: 'Concepts', icon: '💡', color: '#ec4899' },
};

// Helper function to render formatted content with pipe-delimited tables and formatted text
const renderFormattedContent = (text) => {
  if (!text) return null;

  const lines = text.split('\n');
  const elements = [];
  let currentTableLines = [];

  const flushTable = () => {
    if (currentTableLines.length > 0) {
      elements.push(
        <table key={`table-${elements.length}`} className="formatted-table">
          <tbody>
            {currentTableLines.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {row.map((cell, cellIdx) => (
                  <td key={cellIdx}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
      currentTableLines = [];
    }
  };

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) {
      flushTable();
      elements.push(<div key={`empty-${lineIdx}`} className="content-spacer" />);
      return;
    }

    // Check if line contains pipe separators (table row)
    if (line.includes('|')) {
      const cells = line.split('|').map(cell => cell.trim()).filter(cell => cell);
      currentTableLines.push(cells);
      return;
    }

    // Flush any pending table
    flushTable();

    // Check if line has bold markers
    if (line.includes('**') || line.includes('__')) {
      const parts = line.split(/(\*\*|__)([^*_]+)(\*\*|__)/g);
      const rendered = [];
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === '**' || parts[i] === '__') continue;
        if (i > 0 && (parts[i - 1] === '**' || parts[i - 1] === '__')) {
          rendered.push(<strong key={i}>{parts[i]}</strong>);
        } else {
          rendered.push(parts[i]);
        }
      }
      elements.push(
        <div key={lineIdx} className="solution-line">
          {rendered}
        </div>
      );
      return;
    }

    // Regular text line
    elements.push(
      <div key={lineIdx} className="solution-line">
        {trimmed}
      </div>
    );
  });

  flushTable();
  return elements;
};

export default function QuickReference() {
  const { sessionId, quickRef, setQuickRef, theme, uploadedDocs } = useApp();
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [pinned, setPinned] = useState(new Set());
  const [selectedItem, setSelectedItem] = useState(null);
  const [activeTab, setActiveTab] = useState('reference'); // 'reference', 'notes', or 'examples'
  const [solvedExamples, setSolvedExamples] = useState(null);
  const [examplesLoading, setExamplesLoading] = useState(false);
  const [selectedFormula, setSelectedFormula] = useState('all'); // filter examples by formula
  const [currentExampleIndex, setCurrentExampleIndex] = useState(0); // book-style navigation
  const [bookMode, setBookMode] = useState(false); // toggle book view
  const [selectedPdf, setSelectedPdf] = useState('all'); // selected PDF for extraction
  const [pdfList, setPdfList] = useState([]); // list of uploaded PDFs
  const [pdfListLoading, setPdfListLoading] = useState(false);
  const [extractionSource, setExtractionSource] = useState(null); // track if data came from cache or AI

  // Load saved examples on component mount
  useEffect(() => {
    const loadSavedExamples = async () => {
      try {
        const url = `/api/upload/${sessionId}/solved-examples`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`Server error: ${res.status}`);
        }
        const data = await res.json();
        if (data.solvedExamples && data.solvedExamples.length > 0) {
          setSolvedExamples(data);
          console.log('Loaded saved examples:', data.solvedExamples.length);
        }
      } catch (err) {
        console.log('No saved examples found (this is normal on first load):', err.message);
      }
    };

    if (sessionId) {
      loadSavedExamples();
    }
  }, [sessionId]);

  // Load PDF list on component mount and when uploadedDocs changes
  useEffect(() => {
    const loadPdfList = async () => {
      if (!sessionId) return;
      setPdfListLoading(true);
      try {
        const url = `/api/upload/${sessionId}/pdf-list`;
        console.log('Fetching PDF list from:', url);
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`Server error: ${res.status}`);
        }
        const data = await res.json();
        setPdfList(data.pdfs || []);
        console.log('Loaded PDF list:', data.pdfs);
        // Reset selectedPdf if it was deleted
        if (selectedPdf !== 'all' && data.pdfs && !data.pdfs.some(p => p.pdfName === selectedPdf)) {
          setSelectedPdf('all');
        }
      } catch (err) {
        console.error('Error loading PDF list:', err.message);
        setPdfList([]);
      }
      setPdfListLoading(false);
    };

    loadPdfList();
  }, [sessionId, uploadedDocs]);

  const extract = async () => {
    if (!uploadedDocs.length) {
      alert('Upload PDFs first!');
      return;
    }

    // If a specific PDF is selected, extract from that PDF
    if (selectedPdf !== 'all') {
      await extractFromSpecificPdf(selectedPdf);
      return;
    }

    // Otherwise, extract from all PDFs using the old method
    setLoading(true);
    try {
      const url = `/api/upload/${sessionId}/extract-reference`;
      console.log('Calling extract with URL:', url, 'sessionId:', sessionId);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      console.log('Extract response full:', data);
      setQuickRef(data);
      setExtractionSource('ai');

      // Save solved examples from the combined extraction
      if (data.solvedExamples && data.solvedExamples.length > 0) {
        setSolvedExamples({
          solvedExamples: data.solvedExamples
        });
        console.log('Loaded solved examples from combined extraction:', data.solvedExamples.length);
      }

      const total =
        (data.formulas?.length || 0) +
        (data.definitions?.length || 0) +
        (data.dates?.length || 0) +
        (data.concepts?.length || 0);

      console.log('Total items extracted:', total, '| Examples:', data.solvedExamples?.length || 0);

      if (total === 0) {
        console.warn('No structured content found - check server logs');
        alert('No structured content found in your PDFs. Try uploading material with formulas, definitions, or concepts.');
      } else {
        console.log('Successfully extracted', total, 'items');
      }

      // Reload PDF list to update extraction status
      try {
        const pdfListRes = await fetch(`/api/upload/${sessionId}/pdf-list`);
        if (pdfListRes.ok) {
          const pdfListData = await pdfListRes.json();
          setPdfList(pdfListData.pdfs || []);
          console.log('Updated PDF list after extraction');
        }
      } catch (err) {
        console.log('Failed to reload PDF list:', err.message);
      }
    } catch (err) {
      console.error('Extract error:', err);
      alert('Error extracting: ' + err.message);
    }
    setLoading(false);
  };

  // Extract from a specific PDF
  const extractFromSpecificPdf = async (pdfName) => {
    setLoading(true);
    try {
      const url = `/api/upload/${sessionId}/extract-reference-pdf`;
      console.log('Extracting from specific PDF:', pdfName);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdfName })
      });
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      console.log('Extract response from PDF:', data);

      // Set the extraction source (cache or ai)
      setExtractionSource(data.source);

      // Format response to match the expected structure
      const formattedData = {
        formulas: data.formulas || [],
        definitions: data.definitions || [],
        dates: data.dates || [],
        concepts: data.concepts || [],
        pdfName: data.pdfName
      };

      setQuickRef(formattedData);

      // If examples were extracted, save them too
      if (data.solvedExamples && data.solvedExamples.length > 0) {
        setSolvedExamples({
          solvedExamples: data.solvedExamples
        });
        console.log('Loaded solved examples:', data.solvedExamples.length);
      }

      const total =
        (data.formulas?.length || 0) +
        (data.definitions?.length || 0) +
        (data.dates?.length || 0) +
        (data.concepts?.length || 0);

      console.log('Total items extracted from', pdfName, ':', total, '| Source:', data.source);

      if (total === 0) {
        alert(`No content found in ${pdfName}`);
      } else {
        const sourceText = data.source === 'cache' ? '(from cache)' : '(from AI)';
        console.log(`Successfully extracted ${total} items ${sourceText}`);
      }

      // Reload PDF list to update extraction status
      try {
        const pdfListRes = await fetch(`/api/upload/${sessionId}/pdf-list`);
        if (pdfListRes.ok) {
          const pdfListData = await pdfListRes.json();
          setPdfList(pdfListData.pdfs || []);
          console.log('Updated PDF list after extraction');
        }
      } catch (err) {
        console.log('Failed to reload PDF list:', err.message);
      }
    } catch (err) {
      console.error('Extract error:', err);
      alert('Error extracting from ' + pdfName + ': ' + err.message);
    }
    setLoading(false);
  };

  const checkExamplesLoaded = () => {
    // Check if examples are already loaded from extraction
    if (!solvedExamples || !solvedExamples.solvedExamples || solvedExamples.solvedExamples.length === 0) {
      alert('Examples are extracted along with quick reference. Run "Extract" first to get examples!');
      return false;
    }
    return true;
  };

  const extractExamples = async () => {
    if (!uploadedDocs.length) {
      alert('Upload PDFs first!');
      return;
    }
    setExamplesLoading(true);
    try {
      const url = `/api/upload/${sessionId}/extract-examples`;
      console.log('Extracting solved examples from URL:', url);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      console.log('Extracted examples:', data.solvedExamples?.length || 0);
      setSolvedExamples(data);
    } catch (err) {
      console.error('Extract examples error:', err);
      alert('Error extracting examples: ' + err.message);
    }
    setExamplesLoading(false);
  };

  const allItems = useMemo(() => {
    if (!quickRef) return [];
    const items = [];
    Object.entries(quickRef).forEach(([cat, arr]) => {
      if (Array.isArray(arr)) arr.forEach(item => items.push({ ...item, _cat: cat }));
    });
    return items;
  }, [quickRef]);

  const filtered = useMemo(() => {
    return allItems.filter(item => {
      const matchCat = activeCategory === 'all' || item._cat === activeCategory || item.category === activeCategory;
      const matchSearch = !search ||
        item.title?.toLowerCase().includes(search.toLowerCase()) ||
        item.content?.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [allItems, activeCategory, search]);

  const filteredExamples = useMemo(() => {
    if (!solvedExamples?.solvedExamples) return [];
    if (selectedFormula === 'all') return solvedExamples.solvedExamples;

    return solvedExamples.solvedExamples.filter(example =>
      example.relatedFormulas?.some(f => f.toLowerCase() === selectedFormula.toLowerCase())
    );
  }, [solvedExamples, selectedFormula]);

  // Helper function to render content with table detection
  const renderContentWithTables = (content) => {
    if (!content) return null;

    // Check if content looks like a table (pipe-separated or space-separated with numbers)
    if (typeof content === 'string') {
      const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      let tableLines = [];
      let nonTableLines = [];
      let isTableSection = false;
      let lastWasTableRow = false;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Check for pipe-separated format (explicit tables)
        const isPipeTable = line.includes('|') && line.split('|').length > 1;

        // Check for space-separated format (implicit tables)
        // Pattern: 2-8 columns of numbers/values separated by spaces, and multiple rows with same structure
        const spaceSeparatedParts = line.split(/\s+/);
        const isSpaceSeparatedTable = spaceSeparatedParts.length >= 2 &&
          spaceSeparatedParts.length <= 8 &&
          spaceSeparatedParts.some(p => !isNaN(p) && p.length > 0);

        if (isPipeTable || (isSpaceSeparatedTable && !line.match(/^[A-Z][a-z].*:/) && !line.match(/\./))) {
          isTableSection = true;
          lastWasTableRow = true;
          tableLines.push(line);
        } else if (isTableSection && lastWasTableRow && line.match(/^[A-Za-z]/)) {
          // End of table section
          isTableSection = false;
          lastWasTableRow = false;
          nonTableLines.push(line);
        } else {
          if (!isTableSection) lastWasTableRow = false;
          nonTableLines.push(line);
        }
      }

      if (tableLines.length > 1) {
        return (
          <div className="inline-table-container">
            {nonTableLines.length > 0 && (
              <div className="non-table-content">
                {nonTableLines.map((line, idx) => (
                  line.trim() && <div key={idx}>{line}</div>
                ))}
              </div>
            )}
            <table className="inline-table">
              <tbody>
                {tableLines.map((line, rowIdx) => {
                  // Split by pipe if it exists, otherwise split by whitespace
                  let cells;
                  if (line.includes('|')) {
                    cells = line.split('|').map(cell => cell.trim()).filter(cell => cell.length > 0);
                  } else {
                    cells = line.split(/\s+/).filter(cell => cell.length > 0);
                  }

                  return (
                    <tr key={rowIdx} className={rowIdx === 0 ? 'table-header' : ''}>
                      {cells.map((cell, cellIdx) => (
                        rowIdx === 0 ?
                          <th key={cellIdx}>{cell}</th> :
                          <td key={cellIdx}>{cell}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }
    }

    // Default: render as text
    return (
      <div>
        {typeof content === 'string' ?
          content.split('\n').map((line, idx) => line.trim() && <div key={idx}>{line}</div>)
          : content
        }
      </div>
    );
  };

  const getCounts = useMemo(() => {
    if (!quickRef) return {};
    const counts = { all: allItems.length };
    Object.keys(CATEGORY_LABELS).forEach(k => {
      counts[k] = (quickRef[k] || []).length;
    });
    return counts;
  }, [quickRef, allItems]);

  const counts = getCounts;

  const togglePin = (id) => {
    setPinned(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exportCheatSheet = () => {
    const pinnedItems = allItems.filter((_, i) => pinned.has(i));
    const html = `<!DOCTYPE html><html><head><title>Cheat Sheet</title>
<style>body{font-family:sans-serif;padding:20px;max-width:800px;margin:0 auto}
h1{font-size:24px;margin-bottom:20px}
.item{border:1px solid #ddd;border-radius:8px;padding:12px;margin-bottom:12px}
.title{font-weight:bold;margin-bottom:6px}
.content{font-family:monospace;background:#f5f5f5;padding:8px;border-radius:4px;font-size:13px}
@media print{.item{break-inside:avoid}}</style>
</head><body>
<h1>Study Cheat Sheet</h1>
${(pinnedItems.length ? pinnedItems : allItems).map((item, i) => `
<div class="item">
  <div class="title">${item.title || 'Untitled'}</div>
  <div class="content">${item.content || ''}</div>
</div>`).join('')}
</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cheat-sheet.html';
    a.click();
  };

  return (
    <div className="reference-page">
      <div className="reference-header">
        <div>
          <h1>Quick Reference</h1>
          <p>Extract formulas, definitions & key concepts from your PDFs</p>
        </div>
        <div className="reference-toolbar">
          <div className="search-input-wrap">
            <span>⊞</span>
            <input
              className="ref-search"
              placeholder="Search..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {pdfList.length > 0 && (
            <select
              className="pdf-selector"
              value={selectedPdf}
              onChange={e => setSelectedPdf(e.target.value)}
              style={{ marginLeft: '10px', padding: '8px 12px', borderRadius: '6px', border: `1px solid ${theme.primary}`, background: theme.gradient, color: 'white', cursor: 'pointer' }}
            >
              <option value="all">📄 All PDFs ({pdfList.length})</option>
              {pdfList.map((pdf, idx) => (
                <option key={idx} value={pdf.name}>
                  {pdf.extracted ? '✓' : '○'} {pdf.name}
                </option>
              ))}
            </select>
          )}
          {quickRef && (
            <button className="btn-export" onClick={exportCheatSheet}>
              ↓ Export {pinned.size > 0 ? `(${pinned.size} pinned)` : 'all'}
            </button>
          )}
          {extractionSource && (
            <span style={{ fontSize: '12px', marginLeft: '10px', padding: '4px 8px', borderRadius: '4px', background: extractionSource === 'cache' ? '#10b981' : '#f59e0b', color: 'white' }}>
              {extractionSource === 'cache' ? '📦 From Cache' : '⚡ From AI'}
            </span>
          )}
          <button
            className="btn-primary"
            onClick={extract}
            disabled={loading}
            style={{ background: theme.gradient }}
          >
            {loading ? <span className="loading-spinner" /> : '⚡'}
            {loading ? 'Extracting...' : quickRef ? 'Re-extract' : 'Extract Now'}
          </button>
        </div>
      </div>

      <div className="reference-body">
        {quickRef && (
          <div className="ref-sidebar">
            <div className="ref-tab-buttons">
              <button
                className={`ref-tab-btn ${activeTab === 'reference' ? 'active' : ''}`}
                onClick={() => setActiveTab('reference')}
              >
                📚 Reference
              </button>
              <button
                className={`ref-tab-btn ${activeTab === 'notes' ? 'active' : ''}`}
                onClick={() => setActiveTab('notes')}
              >
                📝 Notes
              </button>
              <button
                className={`ref-tab-btn ${activeTab === 'examples' ? 'active' : ''}`}
                onClick={() => {
                  if (checkExamplesLoaded()) {
                    setActiveTab('examples');
                  }
                }}
              >
                ✏️ Examples {solvedExamples?.solvedExamples?.length > 0 && `(${solvedExamples.solvedExamples.length})`}
              </button>
            </div>

            {activeTab === 'reference' && (
              <>
                <button
                  className={`ref-category-btn ${activeCategory === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveCategory('all')}
                >
                  All Items <span className="ref-count">{counts.all}</span>
                </button>
                {Object.entries(CATEGORY_LABELS).map(([key, { label, icon }]) => (
                  <button
                    key={key}
                    className={`ref-category-btn ${activeCategory === key ? 'active' : ''}`}
                    onClick={() => setActiveCategory(key)}
                  >
                    <span>{icon} {label}</span>
                    <span className="ref-count">{counts[key] || 0}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        <div className="ref-content">
          {activeTab === 'reference' ? (
            <>
              {loading ? (
                <div className="ref-loading">
                  <span className="loading-spinner" style={{ width: 32, height: 32, borderTopColor: theme.primary }} />
                  <span>AI is extracting key concepts...</span>
                </div>
              ) : !quickRef ? (
                <div className="ref-empty">
                  <div className="ref-empty-icon">⊟</div>
                  <h3>No reference extracted yet</h3>
                  <p>Upload your PDFs, then click "Extract Now" to generate formulas, definitions, and key concepts</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="ref-empty">
                  <div className="ref-empty-icon">🔍</div>
                  <h3>No results found</h3>
                  <p>Try a different search term or category</p>
                </div>
              ) : (
                <div className="ref-items">
                  {filtered.map((item, i) => {
                    const catInfo = CATEGORY_LABELS[item._cat] || CATEGORY_LABELS.concepts;
                    return (
                      <div
                        key={i}
                        className={`ref-item ${pinned.has(i) ? 'pinned' : ''}`}
                        onClick={() => setSelectedItem({ ...item, index: i })}
                      >
                        <div className="ref-item-header">
                          <div className="ref-item-title">{item.title}</div>
                          <button
                            className="ref-item-pin"
                            onClick={(e) => { e.stopPropagation(); togglePin(i); }}
                            title="Pin to cheat sheet"
                          >
                            {pinned.has(i) ? '★' : '☆'}
                          </button>
                        </div>
                        <div className="ref-item-content">{item.content}</div>
                        <div className="ref-item-category" style={{ color: catInfo.color }}>
                          {catInfo.icon} {catInfo.label}
                        </div>
                        <div className="ref-item-expand">👆 Click to expand</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : activeTab === 'notes' ? (
            <div className="ref-notes">
              <div className="notes-header">
                <h3>Study Notes & Solved Examples</h3>
                <p>Complete worked problems with step-by-step solutions</p>
              </div>
              {quickRef?.formulas?.length > 0 ? (
                <div className="notes-content">
                  {quickRef.formulas.map((formula, idx) => (
                    <div key={idx} className="note-section">
                      <div className="note-formula-header" style={{ borderLeftColor: '#06b6d4' }}>
                        <h4>{formula.title}</h4>
                        <p className="formula-text">{formula.content}</p>
                      </div>
                      <div className="note-details">
                        {formula.variableExplanation && (
                          <div className="detail-block">
                            <h5>🔤 Variables & Symbols</h5>
                            <p>{formula.variableExplanation}</p>
                          </div>
                        )}
                        {formula.howItWorks && (
                          <div className="detail-block">
                            <h5>📌 How It Works</h5>
                            <p>{formula.howItWorks}</p>
                          </div>
                        )}
                        {formula.whenToUse && (
                          <div className="detail-block">
                            <h5>⏰ When To Use</h5>
                            <p>{formula.whenToUse}</p>
                          </div>
                        )}
                        {formula.workedExample && (
                          <div className="detail-block problem-block">
                            <h5>💡 Real-World Worked Example</h5>
                            <div className="problem-solution">
                              {formula.workedExample.problemStatement && (
                                <div className="worked-example-section">
                                  <div className="example-label"><strong>📋 Problem Statement:</strong></div>
                                  <div className="solution-line">{formula.workedExample.problemStatement}</div>
                                </div>
                              )}
                              {formula.workedExample.givenData && (
                                <div className="worked-example-section">
                                  <div className="example-label"><strong>📊 Given Data:</strong></div>
                                  <div className="solution-line">{formula.workedExample.givenData}</div>
                                </div>
                              )}
                              {formula.workedExample.solution && (
                                <div className="worked-example-section">
                                  <div className="example-label"><strong>✍️ Solution:</strong></div>
                                  <div className="solution-box">
                                    {renderContentWithTables(formula.workedExample.solution)}
                                  </div>
                                </div>
                              )}
                              {formula.workedExample.finalAnswer && (
                                <div className="worked-example-section">
                                  <div className="example-label"><strong>✓ Final Answer:</strong></div>
                                  <div className="final-answer-box">{formula.workedExample.finalAnswer}</div>
                                </div>
                              )}
                              {formula.workedExample.explanation && (
                                <div className="worked-example-section">
                                  <div className="example-label"><strong>💬 Explanation:</strong></div>
                                  <div className="solution-line">{formula.workedExample.explanation}</div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        {formula.realWorldExample && (
                          <div className="detail-block problem-block">
                            <h5>🔍 Additional Real-World Application</h5>
                            <div className="problem-solution">
                              {typeof formula.realWorldExample === 'string'
                                ? renderFormattedContent(formula.realWorldExample)
                                : formula.realWorldExample.solution
                                  ? renderFormattedContent(formula.realWorldExample.solution)
                                  : typeof formula.realWorldExample === 'object' && formula.realWorldExample.problemStatement
                                    ? (
                                      <>
                                        <div className="solution-line"><strong>Problem:</strong> {formula.realWorldExample.problemStatement}</div>
                                        <div className="solution-line"><strong>Solution:</strong> {formula.realWorldExample.solution}</div>
                                        <div className="solution-line"><strong>Answer:</strong> {formula.realWorldExample.finalAnswer}</div>
                                      </>
                                    )
                                    : <div className="solution-line">Unable to display example</div>
                              }
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ref-empty">
                  <div className="ref-empty-icon">📝</div>
                  <h3>No formulas extracted yet</h3>
                  <p>Extract reference data first to see formula details and examples</p>
                </div>
              )}
            </div>
          ) : activeTab === 'examples' ? (
            <div className="ref-examples">
              {examplesLoading ? (
                <div className="ref-loading">
                  <span className="loading-spinner" style={{ width: 32, height: 32, borderTopColor: theme.primary }} />
                  <span>Extracting solved examples from PDFs...</span>
                </div>
              ) : !solvedExamples || solvedExamples.solvedExamples?.length === 0 ? (
                <div className="ref-empty">
                  <div className="ref-empty-icon">✏️</div>
                  <h3>No solved examples found</h3>
                  <p>Upload PDFs with solved problems to extract them here</p>
                  <button
                    className="btn-primary"
                    onClick={extractExamples}
                    style={{ background: theme.gradient, marginTop: '20px' }}
                  >
                    Try Extracting Now
                  </button>
                </div>
              ) : (
                <>
                  {bookMode && filteredExamples.length > 0 ? (
                    <div className="examples-book-container">
                      {/* Book-style header */}
                      <div className="book-header">
                        <div className="book-nav-left">
                          <button
                            className="book-nav-btn"
                            onClick={() => setCurrentExampleIndex(Math.max(0, currentExampleIndex - 1))}
                            disabled={currentExampleIndex === 0}
                          >
                            ← Previous
                          </button>
                        </div>
                        <div className="book-info">
                          <span className="book-counter">
                            {currentExampleIndex + 1} / {filteredExamples.length}
                          </span>
                          <div className="book-filter-mini">
                            <select
                              value={selectedFormula}
                              onChange={(e) => {
                                setSelectedFormula(e.target.value);
                                setCurrentExampleIndex(0);
                              }}
                              className="formula-select-mini"
                            >
                              <option value="all">All ({solvedExamples.solvedExamples.length})</option>
                              {quickRef?.formulas?.map((formula, idx) => (
                                <option key={idx} value={formula.title}>
                                  {formula.title}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="book-nav-right">
                          <button
                            className="book-nav-btn"
                            onClick={() => setCurrentExampleIndex(Math.min(filteredExamples.length - 1, currentExampleIndex + 1))}
                            disabled={currentExampleIndex === filteredExamples.length - 1}
                          >
                            Next →
                          </button>
                          <button
                            className="book-toggle-btn"
                            onClick={() => setBookMode(false)}
                            title="Switch to list view"
                          >
                            ≡
                          </button>
                        </div>
                      </div>

                      {/* Book-style content */}
                      {filteredExamples.length > 0 && (
                        <div className="book-page">
                          {(() => {
                            const example = filteredExamples[currentExampleIndex];
                            return (
                              <div className="book-content">
                                <div className="page-number">
                                  {example.pageReference && `Page ${example.pageReference}`}
                                </div>

                                <div className="book-title">{example.title}</div>
                                <span className={`difficulty-badge-large ${example.difficulty || 'medium'}`}>
                                  {example.difficulty || 'Medium'} Difficulty
                                </span>

                                <div className="book-section problem-section">
                                  <h3>📋 Problem Statement</h3>
                                  <div className="book-text problem-text">
                                    {example.problemStatement}
                                  </div>
                                </div>

                                <div className="book-section solution-section">
                                  <h3>✍️ Detailed Solution</h3>

                                  {/* New format: step-by-step with steps array */}
                                  {example.stepByStepSolution && Array.isArray(example.stepByStepSolution) ? (
                                    <div className="steps-container">
                                      {example.stepByStepSolution.map((step, idx) => (
                                        <div key={idx} className="solution-step">
                                          <div className="step-number">Step {step.step}: {step.description}</div>
                                          {step.calculation && (
                                            <div className="step-calculation">
                                              <strong>Calculation:</strong>
                                              <div>{renderFormattedContent(step.calculation)}</div>
                                            </div>
                                          )}
                                          {step.result && (
                                            <div className="step-result">
                                              <strong>Result:</strong> {step.result}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    /* Old format: plain text solution */
                                    <div className="book-solution">
                                      {example.solution && renderContentWithTables(example.solution)}
                                    </div>
                                  )}

                                  {/* Data table if available */}
                                  {example.dataTable && (
                                    <div className="data-table-container">
                                      <strong>Data Table:</strong>
                                      <table className="data-table">
                                        <tbody>
                                          {Array.isArray(example.dataTable) && example.dataTable.map((row, rowIdx) => (
                                            <tr key={rowIdx}>
                                              {row.map((cell, cellIdx) => (
                                                <td key={cellIdx}>{cell}</td>
                                              ))}
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}

                                  {/* Key points if available */}
                                  {example.keyPoints && Array.isArray(example.keyPoints) && example.keyPoints.length > 0 && (
                                    <div className="key-points">
                                      <strong>📌 Key Points:</strong>
                                      <ul>
                                        {example.keyPoints.map((point, idx) => (
                                          <li key={idx}>{point}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>

                                <div className="book-section answer-section">
                                  <h3>✓ Final Answer</h3>
                                  <div className="book-answer">
                                    {example.finalAnswer}
                                  </div>
                                </div>

                                {example.relatedFormulas?.length > 0 && (
                                  <div className="book-section formulas-section">
                                    <h3>🔗 Related Formulas & Concepts</h3>
                                    <div className="formula-tags-book">
                                      {example.relatedFormulas.map((formula, fIdx) => (
                                        <span key={fIdx} className="formula-tag-book">{formula}</span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="examples-list-container">
                      <div className="list-view-header">
                        <h3>Solved Examples from Your PDFs</h3>
                        <div className="list-view-controls">
                          <select
                            value={selectedFormula}
                            onChange={(e) => setSelectedFormula(e.target.value)}
                            className="formula-select"
                          >
                            <option value="all">All Examples ({solvedExamples.solvedExamples.length})</option>
                            {quickRef?.formulas?.map((formula, idx) => (
                              <option key={idx} value={formula.title}>
                                {formula.title} ({solvedExamples.solvedExamples.filter(ex =>
                                  ex.relatedFormulas?.some(f => f.toLowerCase() === formula.title.toLowerCase())
                                ).length})
                              </option>
                            ))}
                          </select>
                          <button
                            className="book-toggle-btn"
                            onClick={() => {
                              setBookMode(true);
                              setCurrentExampleIndex(0);
                            }}
                            title="Switch to book view"
                          >
                            📖
                          </button>
                        </div>
                      </div>
                      <div className="examples-list">
                        {filteredExamples.map((example, idx) => (
                          <div key={idx} className="example-card" onClick={() => { setCurrentExampleIndex(idx); setBookMode(true); }}>
                            <div className="example-header">
                              <h4>{example.title}</h4>
                              <span className={`difficulty-badge ${example.difficulty || 'medium'}`}>
                                {example.difficulty || 'Medium'}
                              </span>
                            </div>
                            <div className="example-preview">
                              {example.problemStatement.substring(0, 150)}...
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Modal for expanded item view */}
      {selectedItem && (
        <div className="ref-modal-overlay" onClick={() => setSelectedItem(null)}>
          <div className="ref-modal" onClick={(e) => e.stopPropagation()}>
            <button className="ref-modal-close" onClick={() => setSelectedItem(null)}>✕</button>

            <div className="ref-modal-content">
              <h2>{selectedItem.title}</h2>

              <div className="modal-section">
                <h4>Definition/Formula</h4>
                <div className="modal-text-box">{selectedItem.content}</div>
              </div>

              {selectedItem._cat === 'formulas' && (
                <>
                  {selectedItem.variableExplanation && (
                    <div className="modal-section">
                      <h4>Variables & Symbols</h4>
                      <div className="modal-text-box">{selectedItem.variableExplanation}</div>
                    </div>
                  )}
                  {selectedItem.howItWorks && (
                    <div className="modal-section">
                      <h4>How It Works</h4>
                      <div className="modal-text-box">{selectedItem.howItWorks}</div>
                    </div>
                  )}
                  {selectedItem.whenToUse && (
                    <div className="modal-section">
                      <h4>When To Use</h4>
                      <div className="modal-text-box">{selectedItem.whenToUse}</div>
                    </div>
                  )}
                  {selectedItem.workedExample && (
                    <div className="modal-section">
                      <h4>💡 Real-World Worked Example</h4>
                      <div className="modal-problem-box">
                        {selectedItem.workedExample.problemStatement && (
                          <div className="worked-example-section">
                            <div className="example-label"><strong>📋 Problem:</strong></div>
                            <div>{selectedItem.workedExample.problemStatement}</div>
                          </div>
                        )}
                        {selectedItem.workedExample.givenData && (
                          <div className="worked-example-section">
                            <div className="example-label"><strong>📊 Given Data:</strong></div>
                            <div>{selectedItem.workedExample.givenData}</div>
                          </div>
                        )}
                        {selectedItem.workedExample.solution && (
                          <div className="worked-example-section">
                            <div className="example-label"><strong>✍️ Solution:</strong></div>
                            <div className="solution-box">{renderFormattedContent(selectedItem.workedExample.solution)}</div>
                          </div>
                        )}
                        {selectedItem.workedExample.finalAnswer && (
                          <div className="worked-example-section">
                            <div className="example-label"><strong>✓ Final Answer:</strong></div>
                            <div className="final-answer-box">{selectedItem.workedExample.finalAnswer}</div>
                          </div>
                        )}
                        {selectedItem.workedExample.explanation && (
                          <div className="worked-example-section">
                            <div className="example-label"><strong>💬 Explanation:</strong></div>
                            <div>{selectedItem.workedExample.explanation}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {selectedItem.realWorldExample && (
                    <div className="modal-section">
                      <h4>Additional Real-World Application</h4>
                      <div className="modal-problem-box">
                        {typeof selectedItem.realWorldExample === 'string'
                          ? renderFormattedContent(selectedItem.realWorldExample)
                          : selectedItem.realWorldExample.solution
                            ? renderFormattedContent(selectedItem.realWorldExample.solution)
                            : typeof selectedItem.realWorldExample === 'object' && selectedItem.realWorldExample.problemStatement
                              ? (
                                <>
                                  <div className="modal-solution-line"><strong>Problem:</strong> {selectedItem.realWorldExample.problemStatement}</div>
                                  <div className="modal-solution-line"><strong>Solution:</strong> {selectedItem.realWorldExample.solution}</div>
                                  <div className="modal-solution-line"><strong>Answer:</strong> {selectedItem.realWorldExample.finalAnswer}</div>
                                </>
                              )
                              : <div className="modal-solution-line">Unable to display example</div>
                        }
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="modal-footer">
                <button
                  className="modal-pin-btn"
                  onClick={() => {
                    togglePin(selectedItem.index);
                    setSelectedItem(null);
                  }}
                  style={{ color: theme.primary }}
                >
                  {pinned.has(selectedItem.index) ? '★ Unpinned' : '☆ Pin to cheat sheet'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
