import { track } from '@vercel/analytics';

// Existing page-level Analytics remains unchanged. Custom events are opt-in
// in the deployment config; all event properties below are public catalog IDs
// or language/category labels, never coordinates, device identifiers or free text.
export const usageEventsEnabled = import.meta.env.VITE_ENABLE_USAGE_EVENTS === 'true';
const allowed = new Set(['mural_open', 'audio_play', 'map_open', 'language_change', 'mural_directions']);
export function guideEvent(name, properties = {}) {
  if (!usageEventsEnabled || !allowed.has(name)) return;
  try {
    const safe = Object.fromEntries(
      Object.entries(properties).filter(([key, value]) =>
        ['mural', 'language', 'category'].includes(key) &&
        typeof value === 'string' && /^[a-z0-9-]{1,60}$/i.test(value))
    );
    track(name, safe);
  } catch {
    // Statistics must never interrupt the guide.
  }
}
