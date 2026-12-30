import React, { useEffect, useRef, useState } from 'react';
import { Footprints, Compass, Bell, BellOff, MapPin, Headphones, Check, X, ArrowUpRight } from 'lucide-react';
import GuideImage from './GuideImage';
import { nextVisit, usableFix, nearbyDiscovery, PROXIMITY_METRES } from '../utils/interactive';
import { distanceKm, formatDistance } from '../utils/experience';
import { navGoogle, navApple } from '../utils/navigation';

export default function VisitExperience({ language, murals, items, visitedIds, label, onOpen, onListen, onVisited, onPassport, blocked }) {
  const en = language === 'en';
  const [active, setActive] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [fix, setFix] = useState(null);
  const [status, setStatus] = useState('idle');
  const [preferredId, setPreferredId] = useState(null);
  const [notice, setNotice] = useState(null);
  const notified = useRef(new Set());
  const lastNotice = useRef(0);
  const trackingWanted = active && tracking;
  const current = nextVisit(murals, visitedIds, preferredId);
  const count = murals.filter(m => visitedIds.includes(m.id)).length;

  // A watch exists only during an explicitly enabled, visible visit.
  useEffect(() => {
    if (!trackingWanted) return;
    if (!navigator.geolocation) { setStatus('unavailable'); setTracking(false); return; }
    let watch = null, generation = 0, alive = true;
    const stopWatch = () => {
      generation++;
      if (watch != null) navigator.geolocation.clearWatch(watch);
      watch = null;
    };
    const syncVisibility = () => {
      stopWatch();
      if (document.visibilityState !== 'visible') {
        setFix(null); setNotice(null); setStatus('paused'); return;
      }
      const token = generation;
      setStatus('loading');
      try {
        watch = navigator.geolocation.watchPosition(({ coords, timestamp }) => {
          if (!alive || token !== generation) return;
          const next = {lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp};
          if (!usableFix(next)) { setFix(null); setNotice(null); setStatus('weak'); return; }
          setFix(next); setStatus('ready');
        }, error => {
          if (!alive || token !== generation) return;
          setFix(null); setNotice(null);
          setStatus(error.code === 1 ? 'denied' : 'unavailable');
          setTracking(false);
        }, {enableHighAccuracy: true, maximumAge: 10000, timeout: 20000});
      } catch {
        setStatus('unavailable'); setTracking(false);
      }
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => { alive = false; stopWatch(); document.removeEventListener('visibilitychange', syncVisibility); };
  }, [trackingWanted]);

  useEffect(() => {
    if (!fix || !trackingWanted) return;
    const expires = setTimeout(() => { setFix(null); setNotice(null); setStatus('weak'); }, Math.max(0, 60000 - (Date.now() - fix.timestamp)));
    return () => clearTimeout(expires);
  }, [fix, trackingWanted]);

  useEffect(() => {
    if (notice && (!fix || distanceKm(fix, notice) * 1000 > PROXIMITY_METRES ||
      (notice.category === 'murals' && visitedIds.includes(notice.sourceId)))) { setNotice(null); return; }
    if (!trackingWanted || !fix || notice || blocked || Date.now() - lastNotice.current < 45000) return;
    const match = nearbyDiscovery(fix, items, visitedIds, notified.current);
    if (match) { notified.current.add(match.key); lastNotice.current = Date.now(); setNotice(match); }
  }, [trackingWanted, fix, items, visitedIds, notice, blocked]);

  const stop = () => {
    setTracking(false); setFix(null); setNotice(null); setStatus('idle'); setActive(false);
    setPreferredId(null); notified.current.clear(); lastNotice.current = 0;
  };
  const toggleTracking = () => {
    setFix(null); setNotice(null); setStatus(tracking ? 'idle' : 'loading'); setTracking(v => !v);
  };
  const noticeItem = notice && items.find(item => item.key === notice.key);
  const visibleNotice = trackingWanted && noticeItem && !blocked && usableFix(fix) &&
    distanceKm(fix, noticeItem) * 1000 <= PROXIMITY_METRES &&
    !(noticeItem.category === 'murals' && visitedIds.includes(noticeItem.sourceId));
  const direction = current && Number.isFinite(current.lat) && Number.isFinite(current.lng);
  const gpsText = {
    loading: en ? 'Finding your position…' : 'Ricerca della posizione…',
    ready: en ? 'Nearby alerts active · location stays on this device.' : 'Avvisi attivi · la posizione resta sul dispositivo.',
    weak: en ? 'Waiting for a more accurate GPS fix.' : 'In attesa di un segnale GPS più preciso.',
    paused: en ? 'Paused while the app is hidden.' : 'In pausa quando l’app non è visibile.',
    denied: en ? 'Location denied. You can continue manually.' : 'Posizione non consentita. Puoi continuare manualmente.',
    unavailable: en ? 'Location unavailable. You can continue manually.' : 'Posizione non disponibile. Puoi continuare manualmente.'
  };
  return <section id="visita" className="section visit-experience">
    <div className="visit-panel">
      <div className="visit-heading"><div className="visit-symbol"><Footprints aria-hidden="true" size={24}/></div><div><h2>{en ? 'Visit mode' : 'Modalità visita'}</h2><p>{en ? 'Explore one artwork at a time.' : 'Scopri un’opera alla volta.'}</p></div></div>
      {!active ? <button className="primary visit-start" onClick={() => setActive(true)}><Compass size={18}/>{en ? 'Start visit' : 'Inizia la visita'}</button> : <>
        <div className="visit-progress"><span>{count}/{murals.length} {en ? 'visited' : 'visitate'}</span><button className="visit-text-button" onClick={stop}>{en ? 'End visit' : 'Termina visita'}</button></div>
        <div className="visit-progress-track" role="progressbar" aria-label={en ? 'Visit progress' : 'Avanzamento visita'} aria-valuemin={0} aria-valuemax={murals.length} aria-valuenow={count}><span style={{width: (count / Math.max(1,murals.length) * 100) + '%'}}/></div>
        {current ? <>
          <div className="visit-next">
            <GuideImage src={current.image} variant="card" alt="" loading="lazy" sizes="160px"/>
            <div><small>{en ? 'Next unvisited artwork' : 'Prossima opera da visitare'}</small><h3>{label(current, language)}</h3><p>{current.address}</p>
              {direction && usableFix(fix) && <span className="visit-distance"><MapPin size={14}/>{formatDistance(distanceKm(fix,current),language)} · {en ? 'straight line' : 'in linea d’aria'}</span>}
            </div>
          </div>
          <div className="visit-actions">
            <button className="secondary" onClick={() => onOpen({category:'murals',sourceId:current.id})}>{en ? 'Open artwork' : 'Apri scheda'}</button>
            {(language === 'en' ? current.audioEn : current.audioIt) && <button className="secondary" onClick={() => onListen(current)}><Headphones size={17}/>{en ? 'Listen' : 'Ascolta'}</button>}
            {direction && <><a className="link secondary" href={navGoogle(current.lat,current.lng) + "&travelmode=walking"} target="_blank" rel="noreferrer">Google Maps <ArrowUpRight size={14}/></a><a className="link secondary" href={navApple(current.lat,current.lng) + "&dirflg=w"} target="_blank" rel="noreferrer">Apple Maps <ArrowUpRight size={14}/></a></>}
            <button className="primary visit-mark" onClick={() => { onVisited(current.id); setPreferredId(null); }}><Check size={18}/>{en ? 'Mark visited' : 'Segna come visitata'}</button>
          </div>
        </> : <div className="visit-complete"><strong>{en ? 'Visit complete!' : 'Visita completata!'}</strong><button className="secondary" onClick={onPassport}>{en ? 'Open passport' : 'Apri passaporto'}</button></div>}
        <div className="visit-gps">
          <button className="secondary" aria-pressed={tracking} onClick={toggleTracking}>{tracking ? <BellOff size={17}/> : <Bell size={17}/>} {tracking ? (en ? 'Turn off nearby alerts' : 'Disattiva avvisi vicini') : (en ? 'Enable nearby alerts' : 'Attiva avvisi vicini')}</button>
          {status !== 'idle' && <p role="status">{gpsText[status]}</p>}
          {current && tracking && usableFix(fix) && <button className="visit-text-button" onClick={() => { const nearest = nextVisit(murals, visitedIds, null, fix); setPreferredId(nearest?.id || null); }}>{en ? 'Choose nearest unvisited mural' : 'Scegli il murale da visitare più vicino'}</button>}
          <small>{en ? 'Optional, in-app only. No background notifications or location history.' : 'Facoltativo, solo ad app aperta. Nessuna notifica in background o cronologia GPS.'}</small>
        </div>
      </>}
    </div>
    {visibleNotice && <aside className="visit-notice" aria-label={en ? 'Nearby discovery' : 'Scoperta vicina'}>
      <div role="status"><small>{en ? 'Nearby discovery' : 'Scoperta vicina'}</small><strong>{noticeItem.title}</strong></div>
      <button className="visit-notice-open" onClick={() => {setNotice(null);onOpen(noticeItem);}}>{en ? 'Open' : 'Apri'}</button>
      <button className="visit-notice-close" aria-label={en ? 'Dismiss alert' : 'Chiudi avviso'} onClick={() => setNotice(null)}><X size={20}/></button>
    </aside>}
  </section>;
}
