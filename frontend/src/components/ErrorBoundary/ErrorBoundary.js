import React from 'react';

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('Error caught by boundary:', error, errorInfo);
    }

    reset = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '100vh',
                    background: '#0f0f1e',
                    color: '#fff',
                    fontFamily: 'sans-serif',
                    textAlign: 'center',
                    padding: '20px',
                }}>
                    <div style={{ fontSize: '48px', marginBottom: '20px' }}>⚠️</div>
                    <h1>Something Went Wrong</h1>
                    <p style={{ color: '#aaa', marginBottom: '20px' }}>
                        An unexpected error occurred. Please try refreshing the page.
                    </p>
                    <details style={{
                        textAlign: 'left',
                        background: 'rgba(255,255,255,0.05)',
                        padding: '15px',
                        borderRadius: '8px',
                        marginBottom: '20px',
                        maxWidth: '500px',
                        wordBreak: 'break-all',
                    }}>
                        <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>Error Details</summary>
                        <pre style={{ marginTop: '10px', fontSize: '12px' }}>
                            {this.state.error?.toString()}
                        </pre>
                    </details>
                    <button
                        onClick={this.reset}
                        style={{
                            background: 'linear-gradient(135deg, #0077ff 0%, #00d4ff 100%)',
                            color: '#fff',
                            border: 'none',
                            padding: '12px 24px',
                            borderRadius: '8px',
                            fontSize: '16px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                        }}
                    >
                        Try Again
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
