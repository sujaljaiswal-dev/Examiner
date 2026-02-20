import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import './Chatbot.css';

const SUGGESTIONS = [
  'What are the most important topics to focus on?',
  'Summarize the key concepts',
  'What formulas should I memorize?',
  'What can I skip for the exam?',
  'Give me a quick overview of everything',
];

function formatMessage(text) {
  // Highlight 🔥 high yield markers
  return text
    .replace(/🔥([^\n]+)/g, '<span class="high-yield">🔥$1</span>')
    .replace(/⚡ can skip([^\n]+)/gi, '<span class="can-skip">⚡ can skip$1</span>');
}

export default function Chatbot() {
  const { sessionId, currentSubject, theme, uploadedDocs } = useApp();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();
  const textareaRef = useRef();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const userMsg = text || input.trim();
    if (!userMsg) return;

    const newMessages = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          subject: currentSubject || 'Mathematics',
          messages: newMessages,
        }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages([...newMessages, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    }
    setLoading(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="chatbot-page">
      <div className="chat-header">
        <div className="chat-avatar" style={{ background: `${theme.primary}18`, border: `1px solid ${theme.primary}30` }}>
          🤖
        </div>
        <div className="chat-header-info">
          <h2>AI Tutor — {currentSubject || 'Mathematics'}</h2>
          <p>Ask anything about your uploaded material</p>
        </div>
        <div className="chat-status">
          <div className="status-dot" />
          {uploadedDocs.length ? `${uploadedDocs.length} doc(s) loaded` : 'No docs loaded'}
        </div>
      </div>

      <div className="messages-container">
        {messages.length === 0 && (
          <div className="welcome-message">
            <div className="welcome-message-icon">💬</div>
            <h3>Ask me anything about your material</h3>
            <p>I'll tell you what's important, what to skip, and what's high-yield for the exam</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`message ${msg.role}`}>
            <div className={`message-avatar ${msg.role === 'user' ? 'msg-user-avatar' : 'msg-ai-avatar'}`}>
              {msg.role === 'user' ? '👤' : '🤖'}
            </div>
            <div>
              <div
                className="message-bubble"
                dangerouslySetInnerHTML={{
                  __html: msg.role === 'assistant' ? formatMessage(msg.content) : msg.content
                }}
              />
              <div className="message-time">{now}</div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="message assistant">
            <div className="message-avatar msg-ai-avatar">🤖</div>
            <div className="message-bubble">
              <div className="typing-indicator">
                <div className="typing-dot" />
                <div className="typing-dot" />
                <div className="typing-dot" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {messages.length === 0 && (
        <div className="chat-suggestions">
          {SUGGESTIONS.map((s, i) => (
            <button key={i} className="suggestion-chip" onClick={() => sendMessage(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="chat-input-area">
        <div className="input-row">
          <textarea
            ref={textareaRef}
            className="chat-textarea"
            placeholder="Ask about your study material..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button
            className="send-btn btn-primary"
            style={{ background: theme.gradient }}
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
          >
            {loading ? <span className="loading-spinner" style={{ width: 18, height: 18 }} /> : '↑'}
          </button>
        </div>
      </div>
    </div>
  );
}
