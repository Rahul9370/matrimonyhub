import React from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Footer } from './Footer';
import { Header } from './Header';

export const AppLayout: React.FC = () => {
  const { sessionNotice, clearSessionNotice } = useAuth();

  return (
    <div className="app-shell">
      <Header />
      {sessionNotice && (
        <div className="container" style={{ paddingTop: '1rem' }}>
          <div className="alert alert-warning" role="alert">
            <span>{sessionNotice}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearSessionNotice}
              style={{ marginLeft: 'auto' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
