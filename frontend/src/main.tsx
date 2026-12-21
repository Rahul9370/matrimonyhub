import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initFrontendTelemetry } from './services/telemetry';
import './styles/global.css';
import './styles/components.css';
import './styles/pages.css';

initFrontendTelemetry();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
