import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {configured,request,archive,isProduction} from './cloud.js';
import {authorizeEditor} from './admin-auth.js';
import {loadWorkspace} from './pro-cloud.js';
import AdminPro from './components/AdminPro.jsx';
import './admin.css';

const recoveryUrl='https://murales-riparbel-git-745e53-bolognesifrancesco01-5019s-projects.vercel.app/admin.html';
function Admin(){
 const [session,setSession]=useState(null),[initial,setInitial]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!session)return;
  const expire=()=>{setSession(null);setInitial(null);setMessage('Sessione scaduta. Le bozze salvate sono conservate. Accedi nuovamente.');};
  const timer=setTimeout(expire,Math.max(0,session.until-Date.now()));
  const restore=e=>{if(e.persisted||Date.now()>=session.until)expire();};
  window.addEventListener('pageshow',restore);
  return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',restore);};
 },[session]);
 async function logout(token){
  setSession(null);setInitial(null);
  await request('/auth/v1/logout?scope=local',token,undefined,'POST').catch(()=>{});
 }
 async function login(form){
  if(busy)return;
  setBusy(true);setMessage('');
  const data=new FormData(form);const email=String(data.get('email')||'').trim();
  let token;
  try{
   const auth=await request('/auth/v1/token?grant_type=password',null,{email,password:data.get('password')});
   token=auth.access_token;
   const verified=await authorizeEditor(request,token,email,Date.now(),archive.editors);
   const workspace=await loadWorkspace(token);
   if(Date.now()>=verified.until)throw Error('Sessione scaduta. Accedi nuovamente.');
   setInitial(workspace);setSession(verified);
  }catch(e){if(token)await logout(token);setMessage(e.message||'Accesso non riuscito.');}
  finally{form.reset();setBusy(false);}
 }
 return <>
  <header className="pro-header"><a href="/" target="_blank" rel="noreferrer">Esplora Riparbella ↗</a><span className="preview-label">{isProduction?'PRODUZIONE · V3.1.1':'ANTEPRIMA · V3.1.1'}</span></header>
  {session?<AdminPro session={session} initial={initial} onLogout={()=>logout(session.token)}/>:<section className="login">
   <small>CONTENT MANAGER PRO</small><h1>Redazione</h1><p>{isProduction?'Accesso riservato. Le pubblicazioni aggiornano la guida pubblica e i QR code esistenti.':'Accedi con lo stesso account. Questo archivio di prova è separato dalla guida pubblica.'}</p>
   {!configured?<p>Il servizio non è configurato in questo ambiente.</p>:<form onSubmit={e=>{e.preventDefault();login(e.currentTarget);}}>
    <fieldset disabled={busy}>
     <label>Email autorizzata<input name="email" type="email" autoComplete="username" required/></label>
     <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
     <div className="login-actions"><button>Accedi</button></div>
     <p><a href={recoveryUrl} target="_blank" rel="noreferrer">Imposta o recupera password nella redazione di prova ↗</a></p>
    </fieldset>
   </form>}
  </section>}
  <div role="status" aria-live="polite">{busy?'Verifica in corso…':message}</div>
 </>;
}
createRoot(document.getElementById('root')).render(<Admin/>);
