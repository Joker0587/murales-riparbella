import React from 'react';
import { Heart, ArrowUpRight } from 'lucide-react';
import GuideImage from './GuideImage';
import CollapsibleSection from './CollapsibleSection';

export function FavoriteButton({ saved, onToggle, language }) {
  const title = language === 'en' ? (saved ? 'Remove from favourites' : 'Save to favourites') : (saved ? 'Rimuovi dai preferiti' : 'Salva nei preferiti');
  return <button type="button" className={'secondary favorite-toggle' + (saved ? ' saved' : '')} onClick={onToggle} aria-pressed={saved}><Heart size={18} fill={saved ? 'currentColor' : 'none'} aria-hidden="true"/>{title}</button>;
}
export default function Favorites({ items, ids, onOpen, onToggle, language }) {
  const en = language === 'en';
  const saved = ids.map(id => items.find(item => item.key === id)).filter(Boolean);
  return <CollapsibleSection id="preferiti" title={en ? 'My favourites' : 'I miei preferiti'} count={saved.length}>
    {!saved.length ? <p className="favorites-empty">{en ? 'Save murals and village landmarks from their cards.' : 'Salva murales e luoghi del borgo direttamente dalle loro schede.'}</p> :
      <div className="favorites-list">{saved.map(item => <article key={item.key} className="favorite-row">
        <button className="favorite-open" onClick={() => onOpen(item)}>
          {item.image && <GuideImage src={item.image} alt="" variant="thumb" loading="lazy"/>}
          <span><small>{item.category === 'murals' ? 'Murales' : (en ? 'Village landmark' : 'Luogo del borgo')}</small><strong>{item.title}</strong></span><ArrowUpRight size={17} aria-hidden="true"/>
        </button>
        <button className="favorite-remove" aria-label={(en ? 'Remove ' : 'Rimuovi ') + item.title} onClick={() => onToggle(item.key)}><Heart size={20} fill="currentColor"/></button>
      </article>)}</div>}
  </CollapsibleSection>;
}
