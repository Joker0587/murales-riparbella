import {guideConfig} from '../config/guide-environment.js';
export const guideMode=import.meta.env?.VITE_GUIDE_ENV||'disabled';
export const archive=guideConfig(guideMode);
export const isProduction=guideMode==='production';
export const host = import.meta.env?.VITE_SUPABASE_URL?.replace(/\/$/, '');
export const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = !!archive && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host) && key?.startsWith('sb_publishable_');

export function authError(status, code) {
  if (status === 429 || ['over_email_send_rate_limit','over_request_rate_limit'].includes(code)) {
    return 'Limite temporaneo di Supabase raggiunto. Attendi prima di riprovare; non richiedere altri link consecutivi.';
  }
  if (code === 'invalid_credentials') return 'Email o password non valida. Se necessario, imposta o recupera la password.';
  if (code === 'weak_password' || code === 'same_password') return 'Scegli una nuova password più robusta e diversa dalla precedente.';
  if (code === 'reauthentication_needed' || code === 'session_expired') return 'Verifica scaduta. Richiedi un nuovo link di recupero.';
  return status === 401 || status === 403 ? 'Accesso negato o scaduto.' : 'Operazione non riuscita. Controlla i dati e riprova.';
}

export async function request(path, token, body, method = body ? 'POST' : 'GET') {
  if (!configured) throw Error('Configurazione mancante.');
  const ctrl = new AbortController();
  const timer = setTimeout(()=>ctrl.abort(), token || body ? 12000 : 2500);
  try {
  const response = await fetch(host + path, {
    method, cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: ctrl.signal,
    headers: {
      apikey: key,
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(method === 'PATCH' && { Prefer: 'return=representation' })
    },
    body: body && JSON.stringify(body)
  });
  if (!response.ok) {
    if (path.startsWith('/auth/v1/')) {
      const detail = await response.json().catch(()=>({}));
      throw Error(authError(response.status, detail?.error_code || detail?.code));
    }
    throw Error(response.status === 401 || response.status === 403
      ? 'Accesso negato o scaduto.' : 'Operazione non riuscita. Controlla i dati e riprova.');
  }
  return response.status === 204 ? null : await response.json();
  } finally {clearTimeout(timer);}
}
export const endpoint = archive ? '/rest/v1/'+archive.prefix+'_content?id=eq.1' : null;
export async function readGuide() {
  const [row] = await request(endpoint);
  if (!Number.isInteger(row?.revision) || row.revision < 0 || !row.changes || typeof row.changes !== 'object' || Array.isArray(row.changes)) throw Error('Guida non disponibile.');
  return row;
}

