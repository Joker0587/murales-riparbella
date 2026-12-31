import React, { useState } from 'react';
import { Stamp, Check, Share2, Download } from 'lucide-react';
import GuideImage from './GuideImage';
import { passportProgress } from '../utils/experience';
import { visitMilestones } from '../utils/interactive';

export default function Passport({ murals, visitedIds, onOpen, onReset, language, label }) {
  const en = language === 'en';
  const { count, total, complete, percent } = passportProgress(murals, visitedIds);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const title = en ? 'Riparbella Passport' : 'Passaporto di Riparbella';
  async function share() {
    const text = en ? 'I explored all ' + total + ' murals in Riparbella!' : 'Ho esplorato tutti i ' + total + ' murales di Riparbella!';
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) await navigator.share({ title, text, url });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text + ' ' + url); setMessage(en ? 'Copied!' : 'Copiato!'); }
      else window.prompt(en ? 'Copy your achievement:' : 'Copia il tuo traguardo:', text + ' ' + url);
    } catch (error) { if (error.name !== 'AbortError') window.prompt(en ? 'Copy your achievement:' : 'Copia il tuo traguardo:', text + ' ' + url); }
  }
  function download() {
    const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 800;
    const c = canvas.getContext('2d'); if (!c) return;
    c.fillStyle = '#f6f1e5'; c.fillRect(0,0,1200,800);
    c.strokeStyle = '#1f6f68'; c.lineWidth = 8; c.strokeRect(40,40,1120,720);
    c.strokeStyle = '#ca963e'; c.lineWidth = 2; c.strokeRect(60,60,1080,680);
    c.textAlign = 'center'; c.fillStyle = '#182230'; c.font = 'bold 42px sans-serif'; c.fillText('ESPLORA RIPARBELLA',600,165);
    c.font = 'bold 56px Georgia'; c.fillText(en ? 'Explorer certificate' : 'Attestato di esploratore',600,285);
    c.font = '30px sans-serif'; c.fillText(en ? 'All murals marked as visited' : 'Tutte le opere segnate come visitate',600,365);
    c.fillStyle = '#1f6f68'; c.font = 'bold 100px sans-serif'; c.fillText(count + ' / ' + total,600,505);
    c.fillStyle = '#182230'; c.font = '25px sans-serif'; c.fillText(new Date().toLocaleDateString(en ? 'en-GB' : 'it-IT'),600,595);
    c.font = '20px sans-serif'; c.fillText(en ? 'Personal souvenir · not an official certificate' : 'Ricordo personale · non è un attestato ufficiale',600,677);
    canvas.toBlob(blob => { if (!blob) return; const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'passaporto-riparbella.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }, 'image/png');
  }
  return <section id="passaporto" className="section progress-section experience-passport">
    <div className="section-heading"><h2>{title}</h2></div>
    <div className="experience-passport-card">
      <div className="experience-passport-head"><div className="experience-icon"><Stamp size={25} aria-hidden="true"/></div><div><strong>{count} / {total} {en ? 'artworks visited' : 'opere visitate'}</strong><p>{en ? 'Collect a stamp for each artwork you mark as visited.' : 'Colleziona un timbro per ogni opera che segni come visitata.'}</p></div><b>{percent}%</b></div>
      <div className="progress-meter" role="progressbar" aria-label={title} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{width:percent+'%'}}/></div>
      <button className="secondary experience-more" onClick={() => setExpanded(v => !v)} aria-expanded={expanded}>{expanded ? (en ? 'Hide stamps' : 'Nascondi timbri') : (en ? 'View my stamps' : 'Guarda i miei timbri')}</button>
      {expanded && <div className="passport-milestones" aria-label={en ? 'Milestones' : 'Traguardi'}>{visitMilestones(total).map((goal,i) => <span key={goal} className={count >= goal ? 'reached' : ''}>{count >= goal ? <Check size={16}/> : <Stamp size={16}/>}<span>{i === 0 ? (en ? 'First discovery' : 'Prima scoperta') : goal === total ? (en ? 'Explorer' : 'Esploratore') : (en ? 'Halfway' : 'A metà strada')} · {goal}/{total}</span></span>)}</div>}
      {expanded && <div className="passport-grid">{murals.map(mural => { const seen = visitedIds.includes(mural.id); return <button key={mural.id} className={'passport-stamp ' + (seen ? 'collected' : '')} onClick={() => onOpen(mural.id)} aria-label={label(mural, language) + ' — ' + (seen ? (en ? 'Visited' : 'Visitata') : (en ? 'Not visited' : 'Da visitare'))}><GuideImage src={mural.image} alt="" variant="thumb" loading="lazy"/><span className="passport-stamp-icon">{seen ? <Check size={16}/> : <Stamp size={16}/>}</span><strong>{label(mural, language)}</strong></button>; })}</div>}
      {complete && <div className="passport-complete" role="status"><h3>{en ? 'You did it!' : 'Ce l’hai fatta!'}</h3><p>{en ? 'All artworks are marked as visited. Keep a personal souvenir of your journey.' : 'Hai segnato tutte le opere come visitate. Conserva un ricordo personale del percorso.'}</p><div className="button-row"><button className="primary" onClick={download}><Download size={18}/> {en ? 'Certificate' : 'Attestato'}</button><button className="secondary" onClick={share}><Share2 size={18}/> {en ? 'Share' : 'Condividi'}</button></div>{message && <p>{message}</p>}</div>}
      {count > 0 && <button className="passport-reset" onClick={() => {if (window.confirm(en ? 'Reset all visit stamps?' : 'Azzerare tutti i timbri della visita?')) onReset();}}>{en ? 'Reset passport' : 'Azzera passaporto'}</button>}
    </div>
  </section>;
}
