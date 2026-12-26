import { base, applyChanges } from './catalog';
import { configured, readGuide } from './cloud';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const render = data => createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App {...data} />
  </React.StrictMode>
);

if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

if (configured) readGuide().then(row => applyChanges(row.changes)).catch(() => base).then(render);
else render(base);
