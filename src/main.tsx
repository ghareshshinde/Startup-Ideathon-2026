import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { applyTheme, savedTheme } from './config/theme.ts';
import './index.css';

// The Saarthi family experience is the front door. The earlier app stays at /?classic=1.
if (window.location.pathname === '/' && !new URLSearchParams(window.location.search).has('classic')) {
  window.location.replace('saarthi/' + window.location.hash);
}

applyTheme(savedTheme());

createRoot(document.getElementById('root')!).render(<App />);
