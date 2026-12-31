import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {base, groups, fields, labels, keyFor, applyChanges, blank, arrayFields, coordinates, mediaFields, mediaOptions, emptyValue, isRequired, prepareChange} from './catalog.js';
import {configured, request, endpoint, readGuide} from './cloud.js';
import {rememberIntent, forgetIntent, takeCallback, authorizeEditor} from './admin-auth.js';
import './admin.css';

// Consume a magic-link callback before React renders. No token is persisted.
let initialCallback = null;
try { initialCallback = takeCallback(window.location.href, window.history, window.localStorage); }
catch { initialCallback = {error:'Impossibile completare l’accesso. Richiedi un nuovo link.'}; }

function Admin(){
  const [email,setEmail]=useState(''),[sent,setSent]=useState(false),[session,setSession]=useState(null);
  const [method,setMethod]=useState('password');
  const [row,setRow]=useState(null),[group,setGroup]=useState('murals'),[selected,setSelected]=useState(keyFor(base.murals[0]));
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(Boolean(initialCallback?.token)),[message,setMessage]=useState(initialCallback?.error||'');
  const items=applyChanges(row?.changes)[group];
  const current=items.find(i=>keyFor(i)===selected);
  const item=draft||current||blank(group);
  const original=base[group].find(i=>keyFor(i)===selected);
  useEffect(()=>{
    if(!session)return;
    const expire=()=>{setSession(null);setDraft(null);setRow(null);setSent(false);setMessage('Sessione scaduta. Accedi nuovamente.');};
    const timer=setTimeout(expire,Math.max(0,session.until-Date.now()));
    const restore=e=>{if(e.persisted || Date.now()>=session.until)expire();};
    window.addEventListener('pageshow',restore);
    return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',restore);};
  },[session]);
  async function run(task){if(busy)return;setBusy(true);setMessage('');try{await task();}catch(e){setMessage(e.message||'Operazione non riuscita.');}finally{setBusy(false);}}
  async function logout(token){await request('/auth/v1/logout?scope=local',token,undefined,'POST').catch(()=>{});}
  async function completeLogin(token, expectedEmail){
    try{
      const verified=await authorizeEditor(request,token,expectedEmail);
      const guide=await readGuide();
      if(Date.now()>=verified.until)throw Error('Sessione scaduta. Accedi nuovamente.');
      setRow(guide);setSession(verified);setEmail('');setSent(false);
    }catch(error){await logout(token);throw error;}
  }
  useEffect(()=>{
    const callback=initialCallback; initialCallback=null;
    if(!callback?.token)return;
    completeLogin(callback.token,callback.email).catch(error=>setMessage(error.message||'Accesso non riuscito.')).finally(()=>setBusy(false));
  },[]);
  async function login(form){
    const data=new FormData(form);
    if(method==='link'){
      try{
        rememberIntent(window.localStorage,email);
        const redirect=window.location.origin+'/admin.html';
        await request('/auth/v1/otp?redirect_to='+encodeURIComponent(redirect),null,{email,create_user:false});
        setSent(true);setMessage('Link inviato. Aprilo nello stesso browser entro 15 minuti.');
      }catch(error){forgetIntent(window.localStorage);throw error;}
      return;
    }
    const auth=await request('/auth/v1/token?grant_type=password',null,{email,password:data.get('password')});
    form.reset();
    if(!auth.access_token)throw Error('Sessione non valida.');
    await completeLogin(auth.access_token,email);
  }
  function canDiscard(){return !draft||window.confirm('Abbandonare le modifiche non pubblicate?');}
  function select(nextGroup,nextId){if(!canDiscard())return;setGroup(nextGroup);setSelected(nextId);setDraft(null);setMessage('');}
  function add(){if(!canDiscard())return;setSelected('cloud-'+crypto.randomUUID());setDraft(blank(group));setMessage('Nuova scheda non pubblicata. Compila i campi obbligatori.');}
  function edit(k,value){setDraft(prev=>({...(prev||item),[k]:value}));}
  async function publish(){
    if(!session||Date.now()>=session.until)throw Error('Sessione scaduta.');
    const changes=prepareChange(row,group,selected,item);
    if(!window.confirm('Pubblicare le modifiche nella guida di ANTEPRIMA?'))return;
    const [saved]=await request(endpoint+'&revision=eq.'+row.revision,session.token,{changes,revision:row.revision+1},'PATCH');
    if(!saved)throw Error('Revisione cambiata o permessi revocati. Conserva il testo e ricarica.');
    setRow(saved);setDraft(null);setMessage('Pubblicata sulla preview. Ricarica la guida per vedere le modifiche.');
  }
  return <>
    <header><a href="/" target="_blank" rel="noreferrer">Esplora Riparbella ↗</a><span className="preview-label">ANTEPRIMA · V3.0.1</span>{session&&<button className="secondary" disabled={busy} onClick={()=>run(async()=>{if(!canDiscard())return;const token=session.token;setSession(null);setDraft(null);setSent(false);setRow(null);setSelected(keyFor(base[group][0]));await logout(token);})}>Esci</button>}</header>
    {!session?<section className="login">
      <small>CONTENT MANAGER</small><h1>Redazione</h1><p>Accesso riservato agli amministratori della guida. I visitatori non devono registrarsi.</p>
      {!configured?<p>Il servizio non è configurato in questo ambiente.</p>:<form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;run(()=>login(form));}}>
        <fieldset disabled={busy}>
          {!sent&&<><label>Email autorizzata<input type="email" autoComplete="email" value={email} required onChange={e=>setEmail(e.target.value)}/></label>
          {method==='password'&&<label>Password<input name="password" type="password" required autoComplete="current-password"/></label>}</>}
          {sent?<><p>Controlla la posta di <strong>{email}</strong>, anche nello spam. Apri il link nello stesso browser in cui lo hai richiesto.</p><button type="button" className="secondary" onClick={()=>{forgetIntent(window.localStorage);setSent(false);setMessage('');}}>Richiedi un altro link</button></>:<button>{method==='password'?'Accedi':'Invia link di accesso'}</button>}
          <button className="secondary" type="button" onClick={()=>{forgetIntent(window.localStorage);setSent(false);setMethod(method==='password'?'link':'password');setMessage('');}}>{method==='password'?'Accesso con link email':'Usa password'}</button>
        </fieldset>
      </form>}
    </section>:<>
      <small>REVISIONE {row.revision}</small><h1>Gestisci la guida</h1>
      <p className="intro">Le modifiche pubblicate sono visibili nella sola anteprima. Le modifiche non pubblicate restano in questa pagina.</p>
      <fieldset disabled={busy}>
        <nav className="section-tabs" aria-label="Sezioni">{Object.entries(groups).map(([k,v])=><button type="button" key={k} aria-pressed={k===group} onClick={()=>select(k,keyFor(applyChanges(row.changes)[k][0]))}>{v} <span>{applyChanges(row.changes)[k].length}</span></button>)}</nav>
        <div className="pair"><label>Scheda<select value={selected} onChange={e=>select(group,e.target.value)}>{!current&&<option value={selected}>Nuova scheda</option>}{items.map(i=><option key={keyFor(i)} value={keyFor(i)}>{i.title||i.name}</option>)}</select></label><button type="button" className="secondary" onClick={add}>+ Nuova scheda</button></div>
        <div className="edit-card">
          {item.image&&<img className="edit-image" src={item.image} alt="Anteprima foto selezionata"/>}
          <div className="form-grid">{fields(group).map(k=>{
            const value=item[k]??emptyValue(k),required=isRequired(group,k);
            if(k==='pending')return <label className="check-label" key={k}><input type="checkbox" checked={Boolean(value)} onChange={e=>edit(k,e.target.checked)}/>{labels[k]}</label>;
            if(mediaFields.has(k))return <label key={k}>{labels[k]}<select value={value} onChange={e=>edit(k,e.target.value)}><option value="">Nessun file</option>{mediaOptions(k).map(p=><option key={p} value={p}>{p.split('/').at(-1).split('?')[0]}</option>)}</select><small>Scegli solo il file effettivamente riferito alla scheda.</small></label>;
            if(coordinates.has(k))return <label key={k}>{labels[k]} *<input inputMode="decimal" value={value} onChange={e=>edit(k,e.target.value)}/></label>;
            if(arrayFields.has(k))return <label className="full" key={k}>{labels[k]} (uno per riga)<textarea rows={3} value={Array.isArray(value)?value.join('\n'):value} onChange={e=>edit(k,e.target.value.split('\n'))}/></label>;
            return <label className={['it','en','description','descriptionEn','intro','introEn','note','noteEn','observe','observeEn','directionsNext','directionsNextEn','credit','creditEn'].includes(k)?'full':''} key={k}>{labels[k]}{required?' *':''}<textarea rows={typeof value==='string'&&value.length>120?6:2} maxLength={12000} value={value} onChange={e=>edit(k,e.target.value)}/></label>;
          })}</div>
        </div>
        <p className="intro">Foto e audio: selezione dai file già presenti nella guida, per mantenere la visita offline. L’upload di nuovi file richiede il prossimo step Storage.</p>
        <footer><button disabled={!draft} onClick={()=>run(publish)}>Pubblica in preview</button><button className="secondary" onClick={()=>{setDraft(null);if(!current)setSelected(keyFor(items[0]));}}>Annulla</button>{original&&<button className="secondary" onClick={()=>setDraft({...original})}>Ripristina originale</button>}</footer>
      </fieldset>
    </>}
    <div role="status" aria-live="polite">{busy?'Operazione in corso…':message}</div>
  </>;
}
createRoot(document.getElementById('root')).render(<Admin/>);
