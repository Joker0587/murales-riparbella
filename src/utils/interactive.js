import { distanceKm } from './experience.js';

export const PROXIMITY_METRES = 60;
export const MAX_ACCURACY_METRES = 50;
export const MAX_FIX_AGE_MS = 60000;

export function nextVisit(murals, visitedIds, preferredId = null, position = null) {
  const visited = new Set(visitedIds);
  const remaining = murals.filter(mural => !visited.has(mural.id));
  const preferred = remaining.find(mural => mural.id === preferredId);
  if (preferred) return preferred;
  if (position && remaining.length) {
    return remaining.filter(m => Number.isFinite(m.lat) && Number.isFinite(m.lng))
      .map(m => ({m, distance: distanceKm(position, m)}))
      .sort((a,b) => a.distance - b.distance)[0]?.m || remaining[0];
  }
  return remaining[0] || null;
}
export function usableFix(fix, now = Date.now()) {
  return Number.isFinite(fix?.lat) && Math.abs(fix.lat) <= 90 &&
    Number.isFinite(fix?.lng) && Math.abs(fix.lng) <= 180 &&
    Number.isFinite(fix?.accuracy) && fix.accuracy >= 0 && fix.accuracy <= MAX_ACCURACY_METRES &&
    Number.isFinite(fix?.timestamp) && now - fix.timestamp <= MAX_FIX_AGE_MS && fix.timestamp <= now + 5000;
}
export function nearbyDiscovery(fix, items, visitedIds, notified, now = Date.now()) {
  if (!usableFix(fix, now)) return null;
  const visited = new Set(visitedIds);
  return items.filter(item => ['murals', 'beyond'].includes(item.category) &&
    Number.isFinite(item.lat) && Number.isFinite(item.lng) &&
    !notified.has(item.key) && !(item.category === 'murals' && visited.has(item.sourceId)))
    .map(item => ({...item, metres: distanceKm(fix, item) * 1000}))
    .filter(item => item.metres <= PROXIMITY_METRES)
    .sort((a,b) => a.metres - b.metres || a.key.localeCompare(b.key))[0] || null;
}
export function toggleFavorite(ids, id, validIds) {
  if (!validIds.includes(id)) return ids;
  return ids.includes(id) ? ids.filter(key => key !== id) : [...ids, id];
}
export function visitMilestones(total) {
  if (!Number.isInteger(total) || total < 1) return [];
  return [...new Set([1, Math.ceil(total / 2), total])].filter(n => n > 0);
}
