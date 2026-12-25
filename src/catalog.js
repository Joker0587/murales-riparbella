import { murals } from './data/murals.js';
import { placesToEat } from './data/placesToEat.js';
import { parkingSpots } from './data/parkingSpots.js';
import { extraPlaces } from './data/extraPlaces.js';

export const base = { murals, placesToEat, parkingSpots, extraPlaces };
export const groups = { murals: 'Murales', placesToEat: 'Dove mangiare', parkingSpots: 'Parcheggi', extraPlaces: 'Oltre i murales' };
export const labels = {
  title: 'Titolo', titleEn: 'Titolo inglese', name: 'Nome', artist: 'Artista',
  address: 'Indirizzo', it: 'Descrizione', en: 'Descrizione inglese',
  observe: 'Cosa osservare', observeEn: 'Cosa osservare in inglese',
  directionsNext: 'Indicazioni', directionsNextEn: 'Indicazioni in inglese',
  intro: 'Introduzione', introEn: 'Introduzione in inglese',
  description: 'Descrizione', descriptionEn: 'Descrizione inglese',
  type: 'Tipologia', bestFor: 'Specialità', note: 'Note', phone: 'Telefono',
  image: 'Foto (percorso /images/ o URL HTTPS)', website: 'Sito web HTTPS'
};
export const keyFor = item => item.id || item.name;
export const fields = item => Object.keys(labels).filter(k => typeof item[k] === 'string');

export function valid(k, value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 12000) return false;
  if (k === 'phone') return /^[+0-9 ().-]+$/.test(value);
  if (k === 'image' || k === 'website') {
    try {
      const url = new URL(value, 'https://local.invalid');
      return url.protocol === 'https:' && !url.username && !url.password &&
        (/^https:\/\//.test(value) || (k === 'image' && value.startsWith('/images/') && url.pathname.startsWith('/images/')));
    } catch { return false; }
  }
  return true;
}

export function applyChanges(changes) {
  return Object.fromEntries(Object.entries(base).map(([group, items]) => [
    group, items.map(item => {
      const patch = changes?.[group]?.[keyFor(item)];
      const result = { ...item };
      for (const k of fields(item)) if (valid(k, patch?.[k])) result[k] = patch[k];
      return result;
    })
  ]));
}
