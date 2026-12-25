const host = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host) && key?.startsWith('sb_publishable_');

export async function request(path, token, body, method = body ? 'POST' : 'GET') {
  if (!configured) throw Error('Configurazione mancante.');
  const response = await fetch(host + path, {
    method, cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: AbortSignal.timeout(token || body ? 12000 : 3000),
    headers: {
      apikey: key,
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(method === 'PATCH' && { Prefer: 'return=representation' })
    },
    body: body && JSON.stringify(body)
  });
  if (!response.ok) throw Error(response.status === 401 || response.status === 403
    ? 'Accesso negato o scaduto.' : 'Operazione non riuscita. Controlla i dati e riprova.');
  return response.status === 204 ? null : response.json();
}
export const endpoint = '/rest/v1/guide_content?id=eq.1';
export async function readGuide() {
  const [row] = await request(endpoint);
  if (!Number.isInteger(row?.revision) || !row.changes || typeof row.changes !== 'object') throw Error('Guida non disponibile.');
  return row;
}
