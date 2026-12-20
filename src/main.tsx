import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './pass3.css';

/** Last line of defence: if any screen throws while rendering, show a readable error instead of a blank page. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Ultron render error', error, info?.componentStack);
  }
  render() {
    if (this.state.error) {
      const w = window as any;
      if (typeof w.__ultronShowBootError === 'function') {
        // Reuse the boot error screen so it looks the same everywhere.
        window.setTimeout(() => w.__ultronShowBootError('ULTRON HIT AN ERROR', String(this.state.error?.message || this.state.error)), 0);
      }
      return (
        <div className="boot-fallback" role="alert">
          <div className="card">
            <h2 className="err-text">Ultron hit an error</h2>
            <p className="small">Your data on this device is not lost.</p>
            <div className="error-box">{String(this.state.error?.message || this.state.error)}</div>
            <div className="row-actions" style={{ marginTop: 12 }}>
              <button className="btn primary small" onClick={() => location.reload()}>
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  rootEl.innerHTML = '';
  createRoot(rootEl).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
