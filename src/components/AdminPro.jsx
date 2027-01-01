import React,{useEffect,useMemo,useState} from 'react';
import {BookOpen,CalendarClock,CheckCircle2,ChevronRight,CloudUpload,Eye,FilePenLine,ImagePlus,LogOut,MapPin,Plus,Search} from 'lucide-react';
import {base,groups,fields,labels,keyFor,applyChanges,blank,arrayFields,coordinates,mediaFields,mediaOptions,emptyValue,isRequired,prepareChange} from '../catalog.js';
import {loadWorkspace,saveDraft,publishDraft,loadRevision,uploadMedia,previewMedia} from '../pro-cloud.js';
import {isProduction} from '../cloud.js';
import {mediaPath} from '../pro-media.js';

function MediaPreview({token,value,field}){
 const [src,setSrc]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{
  let disposed=false,url='';
  setSrc('');setError(false);
  if(value)previewMedia(token,value,field).then(result=>{
   url=result;
   if(disposed&&url.startsWith('blob:'))URL.revokeObjectURL(url);
   else if(!disposed)setSrc(url);
  }).catch(()=>{if(!disposed)setError(true);});
  return ()=>{disposed=true;if(url.startsWith('blob:'))URL.revokeObjectURL(url);};
 },[token,value,field]);
 if(!value)return null;
 if(error)return <p className="media-error">File non disponibile.</p>;
 if(!src)return <p className="media-error">Caricamento anteprima…</p>;
 return field==='image'?<img className="pro-photo" src={src} alt="Foto della scheda" onError={()=>setError(true)}/>:<audio controls preload="metadata" src={src} onError={()=>setError(true)}/>;
}

function Preview({token,item,group}){
 const [language,setLanguage]=useState('it');
 const en=language==='en';
 return <aside className="preview-card">
   <div className="subhead"><h2><Eye size={18}/> Anteprima scheda</h2><div className="language-toggle"><button aria-pressed={!en} onClick={()=>setLanguage('it')}>IT</button><button aria-pressed={en} onClick={()=>setLanguage('en')}>EN</button></div></div>
   {item.image?<MediaPreview token={token} value={item.image} field="image"/>:<div className="image-empty"><ImagePlus size={32}/><span>Foto non selezionata</span></div>}
   <div className="preview-body">
    <h3>{(en&&(item.titleEn||item.nameEn))||item.title||item.name||'Nuova scheda'}</h3>
    <p className="preview-meta">{[item.artist,item.year,item.address].filter(Boolean).join(' · ')}</p>
    <p className="preview-description">{en?(item.en||item.descriptionEn||item.noteEn||item.introEn):(item.it||item.description||item.note||item.intro)||'Descrizione da aggiungere.'}</p>
    {group==='murals'&&<MediaPreview token={token} field={en?'audioEn':'audioIt'} value={en?item.audioEn:item.audioIt}/>}
    <small><MapPin size={14}/> {item.lat!==''&&item.lng!==''?item.lat+', '+item.lng:'Coordinate da aggiungere'}</small>
   </div>
 </aside>;
}

function MediaField({field,value,onEdit,onUpload}){
 return <div className="media-field full">
  <label>{field==='image'?'Fotografia':field==='audioIt'?'Audioguida italiana':'Audioguida inglese'}
   <select value={value} onChange={e=>onEdit(field,e.target.value)}>
    <option value="">Nessun file</option>
    {mediaPath(value,field)&&<option value={value}>File caricato in V3.1</option>}
    {mediaOptions(field).map(p=><option key={p} value={p}>{p.split('/').at(-1).split('?')[0]}</option>)}
   </select>
  </label>
  <label className="file-control"><CloudUpload size={19}/> Carica {field==='image'?'foto':'MP3'} <input type="file" accept={field==='image'?'image/jpeg,image/png,image/webp':'audio/mpeg,.mp3'} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)onUpload(field,file);}}/></label>
  <small>{field==='image'?'JPG, PNG, WebP':'MP3'} · massimo 4 MB</small>
 </div>;
}
export default function AdminPro({session,initial,onLogout}){
 const [workspace,setWorkspace]=useState(initial),[group,setGroup]=useState('murals'),[selected,setSelected]=useState(keyFor(base.murals[0])),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[tab,setTab]=useState('editor'),[search,setSearch]=useState('');
 const catalog=useMemo(()=>applyChanges(workspace.draft.changes),[workspace.draft.changes]);
 const items=catalog[group], current=items.find(i=>keyFor(i)===selected),item=form||current||blank(group),original=base[group].find(i=>keyFor(i)===selected);
 const dirty=JSON.stringify(workspace.draft.changes)!==JSON.stringify(workspace.published.changes);
 const filtered=items.filter(i=>(i.title||i.name||'').toLocaleLowerCase('it').includes(search.toLocaleLowerCase('it')));
 const token=session.token;
 function discardOk(){return !form||window.confirm('Abbandonare le modifiche della scheda non ancora salvate?');}
 function select(nextGroup,id){if(!discardOk())return;setGroup(nextGroup);setSelected(id);setForm(null);setSearch('');setMessage('');}
 function add(){if(!discardOk())return;setSelected('cloud-'+crypto.randomUUID());setForm(blank(group));setMessage('Nuova scheda: compila i campi obbligatori, poi salva la bozza.');}
 function edit(k,v){setForm(prev=>({...prev||item,[k]:v}));}
 async function run(task){if(busy)return;if(Date.now()>=session.until){setMessage('Sessione scaduta: accedi nuovamente.');return;}setBusy(true);setMessage('');try{await task();}catch(e){setMessage(e.message||'Operazione non riuscita.');}finally{setBusy(false);}}
 async function save(){
  const changes=prepareChange(workspace.draft,group,selected,item);
  const draft=await saveDraft(token,workspace.draft,changes);
  setWorkspace(w=>({...w,draft}));setForm(null);setMessage('Bozza salvata. Nessuna modifica pubblica.');
 }
 async function upload(field,file){const path=await uploadMedia(token,file,field);edit(field,path);setMessage('File caricato in area privata. Salva la bozza per conservarne il collegamento.');}
 async function publish(){
  if(form)throw Error('Salva prima le modifiche della scheda.');
  if(!dirty)return;
  if(!window.confirm(isProduction?'Pubblicare tutte le bozze nella GUIDA PUBBLICA? Le modifiche saranno visibili ai visitatori.':'Pubblicare tutte le bozze nella SOLA anteprima V3.1?'))return;
  const result=await publishDraft(token,workspace);
  if(!result?.published||!result?.draft)throw Error('Verifica lo stato della pubblicazione ricaricando il pannello.');
  setWorkspace(w=>({...w,...result,history:[{revision:result.published.revision,published_at:new Date().toISOString()},...w.history].slice(0,30)}));
  setMessage(isProduction?'Pubblicazione completata nella guida pubblica.':'Pubblicazione completata nella sola guida V3.1 di anteprima.');
 }
 async function refresh(){
  if(!discardOk())return;
  const w=await loadWorkspace(token);setWorkspace(w);setForm(null);
  if(!applyChanges(w.draft.changes)[group].some(i=>keyFor(i)===selected))setSelected(keyFor(base[group][0]));
  setMessage('Archivio aggiornato.');
 }
 async function restore(revision){
  if(!discardOk()||!window.confirm('Sostituire la bozza salvata con la revisione '+revision+'? La guida pubblicata non cambia.'))return;
  const changes=await loadRevision(token,revision);
  const w=await saveDraft(token,workspace.draft,changes,workspace.published.revision);
  setWorkspace(prev=>({...prev,draft:w}));setForm(null);setSelected(keyFor(base[group][0]));setTab('editor');setMessage('Revisione ripristinata come bozza. Controllala prima di pubblicare.');
 }
 useEffect(()=>{
  if(!form)return;
  const warn=e=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);
 },[form]);

 return <div className="pro-shell">
  <div className="dashboard-head"><div><small>CONTENT MANAGER PRO</small><h1>Redazione</h1><p>Gestisci i contenuti di Esplora Riparbella.</p></div><button className="secondary" disabled={busy} onClick={()=>{if(discardOk())onLogout();}}><LogOut size={17}/> Esci</button></div>
  <div className="stats">
   <div><BookOpen size={19}/><strong>{Object.values(catalog).reduce((n,a)=>n+a.length,0)}</strong><span>Schede in archivio</span></div>
   <div><FilePenLine size={19}/><strong>{dirty?'Da pubblicare':'Allineata'}</strong><span>Bozza versionata {workspace.draft.version}</span></div>
   <div><CheckCircle2 size={19}/><strong>Rev. {workspace.published.revision}</strong><span>{isProduction?'Pubblicata online':'Pubblicata in anteprima'}</span></div>
  </div>
  <fieldset disabled={busy}>
   <nav className="pro-nav" aria-label="Redazione">
    <button aria-pressed={tab==='editor'} onClick={()=>setTab('editor')}><FilePenLine size={18}/> Schede</button>
    <button aria-pressed={tab==='history'} onClick={()=>setTab('history')}><CalendarClock size={18}/> Storico</button>
    <button className="secondary" onClick={()=>run(refresh)}>Aggiorna</button>
   </nav>
   {tab==='editor'?<>
    <div className="editor-columns">
     <div className="editor-panel">
      <nav className="section-tabs" aria-label="Sezioni">{Object.entries(groups).map(([k,v])=><button type="button" key={k} aria-pressed={k===group} onClick={()=>select(k,keyFor(catalog[k][0]))}>{v}<span>{catalog[k].length}</span></button>)}</nav>
      <div className="pair pro-picker"><label><Search size={16}/> Cerca scheda<input placeholder="Titolo o nome" value={search} onChange={e=>setSearch(e.target.value)}/></label>
       <label>Scheda<select value={selected} onChange={e=>select(group,e.target.value)}>{!current&&<option value={selected}>Nuova scheda</option>}{current&&!filtered.includes(current)&&<option value={selected}>{current.title||current.name}</option>}{filtered.map(i=><option key={keyFor(i)} value={keyFor(i)}>{i.title||i.name}</option>)}</select></label>
       <button className="secondary" onClick={add}><Plus size={17}/> Nuova</button>
      </div>
      <div className="edit-card"><h2>{item.title||item.name||'Nuova scheda'}</h2><div className="form-grid">{fields(group).map(k=>{
       const value=item[k]??emptyValue(k),required=isRequired(group,k);
       if(k==='pending')return <label className="check-label" key={k}><input type="checkbox" checked={Boolean(value)} onChange={e=>edit(k,e.target.checked)}/>{labels[k]}</label>;
       if(mediaFields.has(k))return <MediaField key={k} field={k} value={value} onEdit={edit} onUpload={(field,file)=>run(()=>upload(field,file))}/>;
       if(coordinates.has(k))return <label key={k}>{labels[k]} *<input inputMode="decimal" value={value} onChange={e=>edit(k,e.target.value)}/></label>;
       if(arrayFields.has(k))return <label className="full" key={k}>{labels[k]} (uno per riga)<textarea rows={3} value={Array.isArray(value)?value.join('\n'):value} onChange={e=>edit(k,e.target.value.split('\n'))}/></label>;
       return <label className={['it','en','description','descriptionEn','intro','introEn','note','noteEn','observe','observeEn','directionsNext','directionsNextEn','credit','creditEn'].includes(k)?'full':''} key={k}>{labels[k]}{required?' *':''}<textarea rows={typeof value==='string'&&value.length>120?6:2} maxLength={12000} value={value} onChange={e=>edit(k,e.target.value)}/></label>;
      })}</div></div>
      <div className="local-actions"><button disabled={!form} onClick={()=>run(save)}><FilePenLine size={17}/> Salva bozza</button><button className="secondary" disabled={!form} onClick={()=>{setForm(null);if(!current)setSelected(keyFor(items[0]));}}>Annulla modifiche</button>{original&&<button className="secondary" onClick={()=>setForm({...original})}>Ripristina originale</button>}</div>
     </div>
     <Preview token={token} item={item} group={group}/>
    </div>
    <p className="intro">Le bozze salvate restano private. I nuovi file caricati sono disponibili online dopo la pubblicazione; il pacchetto offline contiene ancora solo i media originali del repository.</p>
   </>:<div className="history-card"><h2>Storico pubblicazioni</h2><p>Ultime 30 revisioni. Un ripristino crea una bozza, senza pubblicare automaticamente.</p>{workspace.history.map(r=><div className="history-row" key={r.revision}><div><strong>Revisione {r.revision}</strong><small>{new Date(r.published_at).toLocaleString('it-IT')}</small></div><button className="secondary" onClick={()=>run(()=>restore(r.revision))}>Ripristina in bozza <ChevronRight size={16}/></button></div>)}</div>}
   <footer className="publish-bar"><div><strong>{form?'Modifiche da salvare':dirty?'Bozza pronta per il controllo':'Nessuna bozza da pubblicare'}</strong><span>{isProduction?'Produzione: visibile a tutti i visitatori':'Solo anteprima V3.1, mai la produzione'}</span></div><button disabled={!!form||!dirty} onClick={()=>run(publish)}>{isProduction?'Pubblica nella guida pubblica':'Pubblica in anteprima'}</button></footer>
  </fieldset>
  <div className="pro-status" role="status" aria-live="polite">{busy?'Operazione in corso…':message}</div>
 </div>;
}
