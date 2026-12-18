import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { reconcileSeedVersion } from './storage/seedReconciler';
import './index.css';
import App from './App';

reconcileSeedVersion();

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
