import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {base, groups, fields, labels, keyFor, applyChanges, blank, arrayFields, coordinates, mediaFields, mediaOptions, emptyValue, isRequired, prepareChange} from './catalog.js';
import {configured, request, endpoint, readGuide} from './cloud.js';
import './admin.css';

function Admin(){
  const [email,setEmail]=useState(''),[sent,setSent]=useState(false),[session,setSession]=useState(null);
  const [method,setMethod]=useState('password');
  const [row,setRow]=useState(null),[group,setGroup]=useState('murals'),[selected,setSelected]=useState(keyFor(base.murals[0]));
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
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
  async function login(form){
    const data=new FormData(form);
    if(method==='otp'&&!sent){await request('/auth/v1/otp',null,{email,create_user:false});setSent(true);return;}
    const auth=method==='password'
      ? await request('/auth/v1/token?grant_type=password',null,{email,password:data.get('password')})
      : await request('/auth/v1/verify',null,{email,token:data.get('code'),type:'email'});
    form.reset();
    if(!auth.access_token||!auth.expires_in)throw Error('Sessione non valida.');
    try{
      const allowed=await request('/rest/v1/guide_editors?select=user_id',auth.access_token);
      if(!Array.isArray(allowed)||!allowed.length)throw Error('Account non autorizzato alla redazione.');
      setRow(await readGuide());setSession({token:auth.access_token,until:Date.now()+auth.expires_in*1000});
    }catch(error){await logout(auth.access_token);throw error;}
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
    <header><a href="/" target="_blank" rel="noreferrer">Esplora Riparbella ↗</a><span className="preview-label">ANTEPRIMA · V3.0</span>{session&&<button className="secondary" disabled={busy} onClick={()=>run(async()=>{if(!canDiscard())return;const token=session.token;setSession(null);setDraft(null);setSent(false);setRow(null);setSelected(keyFor(base[group][0]));await logout(token);})}>Esci</button>}</header>
    {!session?<section className="login">
      <small>CONTENT MANAGER</small><h1>Redazione</h1><p>Accesso riservato agli amministratori della guida. I visitatori non devono registrarsi.</p>
      {!configured?<p>Il servizio non è configurato in questo ambiente.</p>:<form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;run(()=>login(form));}}>
        <fieldset disabled={busy}>
          {!sent&&<><label>Email autorizzata<input type="email" autoComplete="email" value={email} required onChange={e=>setEmail(e.target.value)}/></label>
          {method==='password'&&<label>Password<input name="password" type="password" required autoComplete="current-password"/></label>}</>}
          {sent&&<label>Codice inviato a {email}<input name="code" inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code" required/></label>}
          <button>{method==='password'||sent?'Accedi':'Ricevi codice'}</button>
          <button className="secondary" type="button" onClick={()=>{setSent(false);setMethod(method==='password'?'otp':'password');setMessage('');}}>{method==='password'?'Accesso con codice email':'Usa password'}</button>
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
