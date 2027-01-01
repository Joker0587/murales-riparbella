import {host,key,request,readGuide,archive,isProduction} from './cloud.js';
import {mediaPath,inspectFile} from './pro-media.js';
import {LEGACY_MEDIA} from '../config/guide-environment.js';
const draftPath='/rest/v1/'+archive?.prefix+'_draft?id=eq.1';
const historyPath='/rest/v1/'+archive?.prefix+'_history';
export async function loadWorkspace(token){
 const [published,[draft],history]=await Promise.all([readGuide(),request(draftPath,token),request(historyPath+'?select=revision,published_at&order=revision.desc&limit=30',token)]);
 if(!draft||!Number.isInteger(draft.version)||!Number.isInteger(draft.base_revision)||!draft.changes||!Array.isArray(history))throw Error('Archivio redazione non disponibile.');
 return {published,draft,history};
}
export async function saveDraft(token,draft,changes,baseRevision=draft.base_revision){
 const [saved]=await request(draftPath+'&version=eq.'+draft.version,token,{version:draft.version+1,base_revision:baseRevision,changes},'PATCH');
 if(!saved)throw Error('La bozza è cambiata in un’altra sessione. Ricarica prima di riprovare.');
 return saved;
}
export async function publishDraft(token,workspace){
 try{return await request('/rest/v1/rpc/'+archive.prefix+'_publish',token,{expected_revision:workspace.published.revision,expected_version:workspace.draft.version});}
 catch{throw Error('Pubblicazione non riuscita. Ricarica e verifica la revisione prima di riprovare.');}
}
export async function loadRevision(token,revision){
 if(!Number.isInteger(revision)||revision<0)throw Error('Revisione non valida.');
 const [saved]=await request(historyPath+'?revision=eq.'+revision+'&select=changes',token);
 if(!saved)throw Error('Revisione non disponibile.');
 return saved.changes;
}
async function storageFetch(path,token,options={}){
 if(!token)throw Error('Accesso richiesto.');
 const response=await fetch(host+'/storage/v1/object'+path,{...options,headers:{apikey:key,Authorization:'Bearer '+token,...options.headers},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Storage non disponibile o accesso negato. Verifica spazio e formato del file.');
 return response;
}
export async function uploadMedia(token,file,field){
 const ext=await inspectFile(file,field), path=crypto.randomUUID()+'.'+ext;
 await storageFetch('/'+archive.bucket+'/'+path,token,{method:'POST',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file});
 return '/api/guide-media?path='+path;
}
export async function previewMedia(token,value,field){
 const path=mediaPath(value,field);
 if(!path)return value||'';
 const r=await storageFetch('/authenticated/'+(isProduction&&LEGACY_MEDIA.includes(path)?'guide31-media':archive.bucket)+'/'+path,token);
 return URL.createObjectURL(await r.blob());
}
