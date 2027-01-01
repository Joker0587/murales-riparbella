// Read only public snapshot media; production never reads a new preview file.
import {deploymentMode,guideConfig,SUPABASE_HOST as host,SUPABASE_PUBLISHABLE_KEY as publishable,LEGACY_MEDIA,referencesMedia} from '../config/guide-environment.js';
const pattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp3)$/;
const mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp3:'audio/mpeg'};
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 const mode=deploymentMode(process.env), archive=guideConfig(mode);
 if(!archive)return res.status(404).end();
 const path=req.query.path;
 if(!['GET','HEAD'].includes(req.method)||typeof path!=='string'||!pattern.test(path))return res.status(400).end();
 const range=req.headers.range;
 if(range&&!/^bytes=\d*-\d*$/.test(range))return res.status(416).end();
 try{
  // No privileged credentials or user token; Supabase RLS authorizes published media only.
  let bucket=archive.bucket;
  if(mode==='production'&&LEGACY_MEDIA.includes(path)){
   const snapshot=await fetch(host+'/rest/v1/'+archive.prefix+'_content?id=eq.1&select=changes',{headers:{apikey:publishable},cache:'no-store',signal:AbortSignal.timeout(5000)});
   if(!snapshot.ok)return res.status(502).end();
   const rows=await snapshot.json();
   if(!referencesMedia(rows[0]?.changes,path))return res.status(404).end();
   bucket='guide31-media';
  }
  const upstream=await fetch(host+'/storage/v1/object/authenticated/'+bucket+'/'+path,{
    headers:{apikey:publishable,...(range?{range}:{})},method:req.method,redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(![200,206].includes(upstream.status))return res.status(upstream.status===416?416:404).end();
  res.setHeader('Content-Type',mime[path.split('.').at(-1)]);
  for(const name of ['Content-Range','Content-Length','Accept-Ranges']){
    const value=upstream.headers.get(name);if(value)res.setHeader(name,value);
  }
  if(req.method==='HEAD')return res.status(upstream.status).end();
  const bytes=Buffer.from(await upstream.arrayBuffer());
  if(bytes.length>4000000)return res.status(502).end();
  return res.status(upstream.status).send(bytes);
 }catch{return res.status(502).end();}
}
