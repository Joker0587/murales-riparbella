export function readIds(key, allowedIds, storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage).getItem(key) || '[]');
    if (!Array.isArray(value)) return [];
    const allowed = new Set(allowedIds);
    return [...new Set(value.filter(id => typeof id === 'string' && allowed.has(id)))];
  } catch {
    return [];
  }
}

export function clampFontScale(value) {
  const scale = Number(value);
  return Number.isFinite(scale) && scale > 0
    ? Math.round(Math.min(1.25, Math.max(0.9, scale)) * 100) / 100
    : 1;
}

export function readFontScale(storage) {
  try {
    return clampFontScale((storage ?? globalThis.localStorage).getItem('riparbellaFontScale') ?? 1);
  } catch {
    return 1;
  }
}

export function savePreference(key, value, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(key, value);
  } catch {
    // The guide remains usable when the browser blocks storage or runs out of space.
  }
}

export function muralIdFromHash(hash, items) {
  const id = hash.replace(/^#/, '');
  return items.some(item => item.id === id) ? id : null;
}
