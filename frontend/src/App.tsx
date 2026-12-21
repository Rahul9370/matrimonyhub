import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

const FoundationHome: React.FC = () => (
  <div className="container page-section">
    <div className="card">
      <div className="card-body">
        <h1>MatrimonyHub Frontend Foundation</h1>
        <p className="page-subtitle">
          Core TypeScript foundation, API client, authentication context, and design system initialized.
        </p>
      </div>
    </div>
  </div>
);

export const App: React.FC = () => {
  const baseName = import.meta.env.VITE_BASE_PATH || '/';
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter basename={baseName}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<FoundationHome />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
};

export default App;
