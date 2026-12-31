export function distanceKm(from, to) {
  const rad = n => n * Math.PI / 180;
  const a = Math.sin(rad(to.lat - from.lat) / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(rad(to.lng - from.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}
export function rankNearby(position, items, category = 'all') {
  if (!Number.isFinite(position?.lat) || !Number.isFinite(position?.lng)) return [];
  return items.filter(item => Number.isFinite(item.lat) && Number.isFinite(item.lng) &&
    (category === 'all' || item.category === category))
    .map(item => ({ ...item, distance: distanceKm(position, item) }))
    .sort((a, b) => a.distance - b.distance || a.key.localeCompare(b.key));
}
export function formatDistance(km, language) {
  return km < 1 ? Math.round(km * 1000) + ' m' :
    new Intl.NumberFormat(language === 'en' ? 'en-GB' : 'it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km) + ' km';
}
export const collectionYear = mural => mural.year || (mural.id.startsWith('nuova-opera-2026-') ? '2026' : '');
export function filterCollection(items, { year = '', artist = '', project = '', query = '' } = {}) {
  const search = query.trim().toLocaleLowerCase();
  return items.filter(mural => (!year || collectionYear(mural) === year) &&
    (!artist || mural.artist === artist) &&
    (!project || (project === 'fiabe2026' && mural.id.startsWith('nuova-opera-2026-'))) &&
    (!search || [mural.title, mural.pending ? mural.title.replace("Nuova opera", "New artwork") : "", mural.artist, mural.address, mural.year, collectionYear(mural), mural.it, mural.en, ...(mural.tags || []), ...(mural.tagsEn || [])].join(' ').toLocaleLowerCase().includes(search)));
}
export function passportProgress(items, ids) {
  const valid = new Set(ids);
  const count = items.filter(item => valid.has(item.id)).length;
  return { count, total: items.length, complete: items.length > 0 && count === items.length, percent: items.length ? Math.round(count / items.length * 100) : 0 };
}
export function formatTime(seconds) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
}
