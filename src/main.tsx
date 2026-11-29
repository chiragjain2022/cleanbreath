/**
 * @fileoverview Browser entry point mounting the root CleanBreath React application.
 */

import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from '@/App';
import { ErrorBoundary } from '@/components/ui';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root mount element "#root" was not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary scopeName="Root">
      <App />
    </ErrorBoundary>
  </StrictMode>
);
