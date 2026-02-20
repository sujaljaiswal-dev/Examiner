import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import Sidebar from './components/Sidebar/Sidebar';
import Dashboard from './components/Dashboard/Dashboard';
import Flashcards from './components/Flashcards/Flashcards';
import QuickReference from './components/QuickReference/QuickReference';
import Chatbot from './components/Chatbot/Chatbot';
import ExamMode from './components/ExamMode/ExamMode';
import ExamTimetable from './components/ExamTimetable/ExamTimetable';
import './styles/global.css';
import './App.css';

function AppLayout() {
    const { activePage, theme } = useApp();

    return (
        <div className="app-layout">
            {/* Dynamic accent color injection */}
            <style>{`
        :root {
          --accent: ${theme.primary};
          --accent-2: ${theme.secondary};
        }
      `}</style>

            {/* Background glow effect */}
            <div
                className="bg-glow"
                style={{
                    background: `radial-gradient(ellipse 60% 40% at 20% 50%, ${theme.primary}08 0%, transparent 70%)`,
                }}
            />
            <div
                className="bg-glow bg-glow-2"
                style={{
                    background: `radial-gradient(ellipse 40% 60% at 80% 50%, ${theme.secondary}06 0%, transparent 70%)`,
                }}
            />

            <Sidebar />

            <main className="main-content">
                {activePage === 'dashboard' && <Dashboard />}
                {activePage === 'flashcards' && <Flashcards />}
                {activePage === 'reference' && <QuickReference />}
                {activePage === 'chatbot' && <Chatbot />}
                {activePage === 'exammode' && <ExamMode />}
                {activePage === 'timetable' && <ExamTimetable />}
            </main>
        </div>
    );
}

export default function App() {
    return (
        <ErrorBoundary>
            <AppProvider>
                <AppLayout />
            </AppProvider>
        </ErrorBoundary>
    );
}
