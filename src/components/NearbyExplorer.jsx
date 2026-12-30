import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LocateFixed, MapPin, ArrowUpRight } from 'lucide-react';
import GuideImage from './GuideImage';
import { rankNearby, formatDistance } from '../utils/experience';

export default function NearbyExplorer({ items, language, onOpenMural, t }) {
  const en = language === 'en';
  const [category, setCategory] = useState('all');
  const [position, setPosition] = useState(null);
  const [status, setStatus] = useState('idle');
  const [expanded, setExpanded] = useState(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const labels = { all: en ? 'All' : 'Tutti', murals: t.mapFilterMurals, beyond: t.mapFilterBeyond, food: t.mapFilterFood, parking: t.mapFilterParking };
  const ranked = useMemo(() => rankNearby(position, items, category), [position, items, category]);
  const locate = () => {
    if (!navigator.geolocation) { setStatus('unavailable'); return; }
    setStatus('loading');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!active.current) return;
      setPosition({ lat: coords.latitude, lng: coords.longitude });
      setStatus('ready');
    }, error => {
      if (!active.current) return;
      setPosition(null);
      setStatus(error.code === 1 ? 'denied' : 'unavailable');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  };
  return <section id="vicino" className="section experience-nearby">
    <div className="section-heading"><h2>{en ? 'Explore nearby' : 'Esplora intorno a te'}</h2></div>
    <div className="experience-panel">
      <div className="experience-lead"><div className="experience-icon"><LocateFixed size={25} aria-hidden="true"/></div><div><h3>{en ? 'What is near you?' : 'Cosa c’è vicino a te?'}</h3><p>{en ? 'Discover nearby artworks, landmarks, food and parking.' : 'Scopri opere, luoghi, ristoranti e parcheggi nelle vicinanze.'}</p></div></div>
      <button className="primary experience-locate" disabled={status === 'loading'} onClick={locate}><LocateFixed size={18} aria-hidden="true"/>{status === 'loading' ? (en ? 'Locating…' : 'Localizzazione…') : position ? (en ? 'Update location' : 'Aggiorna posizione') : (en ? 'Use my location' : 'Usa la mia posizione')}</button>
      {status === 'denied' && <p role="status">{en ? 'Location permission denied. Enable it in browser settings or use the map below.' : 'Posizione non consentita. Abilitala nel browser oppure usa la mappa qui sotto.'}</p>}
      {status === 'unavailable' && <p role="status">{en ? 'Location unavailable. Try again or use the map.' : 'Posizione non disponibile. Riprova oppure usa la mappa.'}</p>}
      {position && <>
        <div className="experience-filters" role="group" aria-label={en ? 'Nearby categories' : 'Categorie vicine'}>{Object.entries(labels).map(([key,label]) => <button key={key} aria-pressed={category === key} onClick={() => {setCategory(key);setExpanded(false);}}>{label}</button>)}</div>
        <p className="experience-note">{en ? 'Straight-line distances, not walking distances. Location is not saved.' : 'Distanze in linea d’aria, non a piedi. La posizione non viene salvata.'}</p>
        <div className="experience-near-list">{ranked.slice(0, expanded ? ranked.length : 5).map(item => {
          const content = <>
            {item.image ? <GuideImage src={item.image} alt="" variant="thumb" loading="lazy"/> : <span className="experience-near-icon"><MapPin aria-hidden="true"/></span>}
            <span className="experience-near-copy">
              <small>{labels[item.category]} · {formatDistance(item.distance, language)}</small>
              <strong>{item.title}</strong>
              {item.category === 'murals' && <span className="experience-near-caption">{t.openCard}</span>}
            </span>
          </>;
          return <article key={item.key} className="experience-near-item">
            {item.category === 'murals'
              ? <button type="button" className="experience-near-main experience-near-open" aria-label={t.openCard + ': ' + item.title} onClick={() => onOpenMural(item.sourceId)}>{content}</button>
              : <div className="experience-near-main">{content}</div>}
            <a className="experience-directions" href={item.mapsUrl} target="_blank" rel="noreferrer" aria-label={t.takeMe + ': ' + item.title}><ArrowUpRight size={20} aria-hidden="true"/></a>
          </article>;
        })}</div>
        {!ranked.length && <p>{en ? 'No places found in this category.' : 'Nessun luogo in questa categoria.'}</p>}
        {ranked.length > 5 && <button className="secondary experience-more" onClick={() => setExpanded(v => !v)}>{expanded ? (en ? 'Show less' : 'Mostra meno') : (en ? 'Show all' : 'Mostra tutti')}</button>}
      </>}
    </div>
  </section>;
}
