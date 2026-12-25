import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { base, groups, fields, labels, keyFor, applyChanges, valid } from './catalog';
import { configured, request, endpoint, readGuide } from './cloud';
import './admin.css';

function Admin() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [session, setSession] = useState(null);
  const [row, setRow] = useState(null);
  const [group, setGroup] = useState('murals');
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const original = base[group][index];
  const items = applyChanges(row?.changes)[group];
  const current = items[index];
  const item = draft || current;

  useEffect(() => {
    if (!session) return;
    const timeout = setTimeout(() => location.reload(), Math.max(0, session.until - Date.now()));
    const clear = e => { if (e.persisted) location.reload(); };
    window.addEventListener('pageshow', clear);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('pageshow', clear);
    };
  }, [session]);

  async function run(task) {
    setBusy(true);
    setMessage('');
    try { await task(); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function login(form) {
    if (!sent) {
      await request('/auth/v1/otp', null, { email, create_user: false });
      setSent(true);
      return;
    }
    const token = new FormData(form).get('code');
    form.reset();
    const auth = await request('/auth/v1/verify', null, { email, token, type: 'email' });
    if (!auth.access_token || !auth.expires_in) throw Error('Sessione non valida.');
    try {
      const allowed = await request('/rest/v1/guide_editors?select=user_id', auth.access_token);
      if (!allowed.length) throw Error('Account non autorizzato.');
      setRow(await readGuide());
      setSession({ token: auth.access_token, until: Date.now() + auth.expires_in * 1000 });
    } catch (error) {
      await logout(auth.access_token);
      throw error;
    }
  }

  async function logout(token) {
    await request('/auth/v1/logout?scope=local', token, {}, 'POST').catch(() => {});
  }

  function select(nextGroup, nextIndex) {
    if (draft && !confirm('Abbandonare le modifiche non pubblicate?')) return;
    setDraft(null);
    setMessage('');
    setGroup(nextGroup);
    setIndex(nextIndex);
  }

  async function publish() {
    const patch = {};
    for (const k of fields(original)) {
      if (item[k] === original[k]) continue;
      if (!valid(k, item[k])) throw Error('Controlla il campo «' + labels[k] + '».');
      patch[k] = item[k];
    }
    if (!confirm('Pubblicare le modifiche nella guida pubblica?')) return;
    const changes = structuredClone(row.changes);
    changes[group] ??= {};
    changes[group][keyFor(original)] = patch;
    const [saved] = await request(endpoint + '&revision=eq.' + row.revision, session.token,
      { changes, revision: row.revision + 1 }, 'PATCH');
    if (!saved) throw Error('Versione cambiata o permessi revocati. Copia il testo e ricarica la pagina.');
    setRow(saved);
    setDraft(null);
    setMessage('Pubblicato. Ricarica la guida per vedere le modifiche.');
  }

  return <>
    <header><a href="/" target="_blank" rel="noreferrer">Murales di Riparbella ↗</a>
      {session && <button disabled={busy} onClick={() => run(async () => {
        if (draft && !confirm('Uscire senza pubblicare?')) return;
        setSession(null);
        setDraft(null);
        setSent(false);
        await logout(session.token);
      })}>Esci</button>}</header>
    {!session ? <section>
      <small>REDAZIONE</small><h1>Accesso riservato</h1>
      {!configured ? <p>Il servizio di accesso non è configurato.</p> :
      <form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; run(() => login(form)); }}>
        <fieldset disabled={busy}>
          {!sent ? <label>Email autorizzata<input type="email" autoComplete="email" value={email} required onChange={e => setEmail(e.target.value.trim())}/></label>
          : <label>Codice inviato a {email}<input name="code" inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code" required/></label>}
          <button>{sent ? 'Accedi' : 'Ricevi codice'}</button>
          {sent && <button type="button" onClick={() => {setSent(false); setMessage('');}}>Ricomincia</button>}
        </fieldset>
      </form>}
    </section> : <>
      <small>REDAZIONE / REVISIONE {row.revision}</small>
      <h1>Modifica la guida</h1>
      <fieldset disabled={busy}>
        <div className="pair">
          <label>Sezione<select value={group} onChange={e => select(e.target.value, 0)}>
            {Object.entries(groups).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
          <label>Scheda<select value={index} onChange={e => select(group, Number(e.target.value))}>
            {items.map((v,i) => <option key={i} value={i}>{i+1} · {v.title || v.name}</option>)}
          </select></label>
        </div>
        {fields(original).map(k => <label key={k}>{labels[k]}
          <textarea rows={item[k].length > 120 ? 6 : 2} maxLength={12000} value={item[k]}
            onChange={e => setDraft({...item, [k]: e.target.value})}/>
        </label>)}
        <footer>
          <button disabled={!draft} onClick={() => run(publish)}>Pubblica</button>
          <button onClick={() => setDraft(null)}>Annulla</button>
          <button onClick={() => setDraft(original)}>Ripristina originale</button>
        </footer>
      </fieldset>
    </>}
    <div role="status">{busy ? 'Operazione in corso…' : message}</div>
  </>;
}
createRoot(document.getElementById('root')).render(<Admin/>);
