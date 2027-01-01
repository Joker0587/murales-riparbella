// Passwordless sign-in with Supabase's default magic-link email.
// Store only a short-lived sign-in intent, never access or refresh tokens.
export const INTENT_KEY = 'riparbella-admin-link-v2';
export const INTENT_TTL = 15 * 60 * 1000;
const normalizeEmail = email => String(email || '').trim().toLowerCase();

export function rememberIntent(storage, email, now = Date.now(), purpose = 'magiclink') {
  if (!['magiclink','recovery'].includes(purpose)) throw Error('Richiesta non valida.');
  const intent = {email: normalizeEmail(email), expires: now + INTENT_TTL, purpose};
  storage.setItem(INTENT_KEY, JSON.stringify(intent));
  return intent;
}

export function forgetIntent(storage) {
  try { storage.removeItem(INTENT_KEY); } catch {}
}

export function readIntent(storage, now = Date.now()) {
  try {
    const intent = JSON.parse(storage.getItem(INTENT_KEY) || 'null');
    if (intent && typeof intent.email === 'string' && intent.email &&
        ['magiclink','recovery'].includes(intent.purpose) && Number.isFinite(intent.expires) && intent.expires > now && intent.expires <= now + INTENT_TTL) return intent;
  } catch {}
  forgetIntent(storage);
  return null;
}

export function takeCallback(href, history, storage, now = Date.now()) {
  const url = new URL(href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const authKeys = ['access_token','refresh_token','error','error_code','error_description','code','token_hash'];
  const hasCallback = authKeys.some(key => fragment.has(key) || url.searchParams.has(key));
  if (!hasCallback) { readIntent(storage, now); return null; }
  // Remove credentials/errors from the URL before rendering or making requests.
  history.replaceState(null, '', url.pathname);
  const intent = readIntent(storage, now);
  forgetIntent(storage);
  if (fragment.has('error') || url.searchParams.has('error') || fragment.has('error_code') || url.searchParams.has('error_code')) {
    return {error:'Link scaduto o non valido. Richiedine uno nuovo.'};
  }
  if (!intent) return {error:'Richiedi un nuovo link e aprilo nello stesso browser entro 15 minuti.'};
  const token = fragment.get('access_token');
  if (fragment.get('type') !== intent.purpose || fragment.get('token_type')?.toLowerCase() !== 'bearer' ||
      !token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 16000) {
    return {error:'Link non valido. Richiedine uno nuovo.'};
  }
  return {token, email:intent.email, purpose:intent.purpose};
}

export function sessionExpiry(token, now = Date.now()) {
  // The token MUST also be validated by the server before authorizing an editor.
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    const until = payload.exp * 1000;
    if (Number.isFinite(until) && until > now) return until;
  } catch {}
  throw Error('Sessione non valida o scaduta.');
}

export async function authorizeEditor(request, token, expectedEmail, now = Date.now(), editorTable = 'guide_editors') {
  const until = sessionExpiry(token, now);
  const user = await request('/auth/v1/user', token);
  if (!user?.id || !user.email_confirmed_at || normalizeEmail(user.email) !== normalizeEmail(expectedEmail)) {
    throw Error('Account non corrispondente alla richiesta di accesso.');
  }
  if(!['guide_editors','guide31live_editors'].includes(editorTable))throw Error('Archivio non autorizzato.');
  const allowed = await request('/rest/v1/'+editorTable+'?select=user_id', token);
  if (!Array.isArray(allowed) || !allowed.some(row => row.user_id === user.id)) {
    throw Error('Account non autorizzato alla redazione.');
  }
  return {token, until};
}

export function validatePassword(password, confirmation) {
  // Supabase password hashing has a 72-byte limit; avoid silent truncation.
  if (typeof password !== 'string' || password.length < 12 || new TextEncoder().encode(password).length > 72) {
    throw Error('Scegli una password di almeno 12 caratteri e non oltre 72 byte.');
  }
  if (password !== confirmation) throw Error('Le password non coincidono.');
}

export async function updateRecoveredPassword(request, session, password, confirmation, now = Date.now()) {
  validatePassword(password, confirmation);
  if (!session || session.purpose !== 'recovery' || session.until <= now) throw Error('Sessione di recupero scaduta. Richiedi un nuovo link.');
  await authorizeEditor(request, session.token, session.email, now);
  await request('/auth/v1/user', session.token, {password}, 'PUT');
}
