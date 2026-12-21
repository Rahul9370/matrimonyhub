import React from 'react';
import { reportFrontendTelemetry } from '../services/telemetry';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    reportFrontendTelemetry({
      kind: 'route_error',
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
      message: error.name || 'RenderError',
    });
    if (import.meta.env.DEV) {
      console.error('Unhandled UI error:', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container page-section">
          <div className="empty-state">
            <h2>Something went wrong</h2>
            <p className="form-hint">An unexpected interface error occurred. Please refresh or return home.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
