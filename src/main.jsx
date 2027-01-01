import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import AppErrorBoundary from './components/AppErrorBoundary';
import './styles.css';
import './immersive.css';
import {base,applyChanges} from './catalog.js';
import {configured,readGuide,isProduction} from './cloud.js';
import {readSnapshot,saveSnapshot} from './guideSnapshot.js';

import {productionSeed} from './data/production-seed.js';

const root=createRoot(document.getElementById('root'));
async function boot(){
  let data=base;
  if(configured){
    let storage;try{storage=window.localStorage;}catch{}
    let row=readSnapshot(storage) || (isProduction ? productionSeed : null);
    if(navigator.onLine!==false){
      try{row=await readGuide();saveSnapshot(storage,row);}catch{/* cached public content when unavailable */}
    }
    if(row)data=applyChanges(row.changes);
  }
  root.render(<React.StrictMode><AppErrorBoundary><App {...data}/></AppErrorBoundary></React.StrictMode>);
}
boot();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = () => navigator.serviceWorker.register('/sw.js')
    .catch(error => console.warn('PWA registration failed', error));
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
