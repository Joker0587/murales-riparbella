import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { murals } from '../src/data/murals.js';
import { extraPlaces } from '../src/data/extraPlaces.js';
import { placesToEat } from '../src/data/placesToEat.js';
import { parkingSpots } from '../src/data/parkingSpots.js';
import { optimizedImageUrl, IMAGE_WIDTHS } from '../src/utils/images.js';

const pathOnly = url => url.split('?')[0];
export function catalogMedia() {
  const sources = [...new Set([...murals, ...extraPlaces, ...placesToEat, ...parkingSpots]
    .map(item => item.image).filter(url => typeof url === 'string' && url.startsWith('/images/')).map(pathOnly))];
  const images = [...new Set(sources.flatMap(source => IMAGE_WIDTHS.map(width => optimizedImageUrl(source, width, ''))))];
  const audio = ['it','en'].flatMap(lang => [...new Set(murals.map(m => m[lang === 'it' ? 'audioIt' : 'audioEn'])
    .filter(url => typeof url === 'string' && url.startsWith('/audio/' + lang + '/')))].map(path => ({path, group:lang})));
  return [...images.map(path => ({path, group:'photos'})), ...audio];
}
export async function buildOfflineManifest(outDir) {
  return Promise.all(catalogMedia().map(async item => {
    try { const info = await stat(join(outDir, item.path.slice(1))); return {...item, bytes:info.isFile() ? info.size : 0}; }
    catch { return {...item, bytes:0}; }
  }));
}
