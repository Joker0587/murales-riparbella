// Only the isolated preview can serve promoted private-bucket files.
const host='https://teeqndylvwnlopsepzjq.supabase.co';
const publishable='sb_publishable_IjSuQkDFF9-r0s1k0cRJQQ_BmlYN-3J';
const pattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp3)$/;
const mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp3:'audio/mpeg'};
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='feature/v3.1-content-manager-pro')return res.status(404).end();
 const path=req.query.path;
 if(!['GET','HEAD'].includes(req.method)||typeof path!=='string'||!pattern.test(path))return res.status(400).end();
 const range=req.headers.range;
 if(range&&!/^bytes=\d*-\d*$/.test(range))return res.status(416).end();
 try{
  // No privileged credentials or user token; Supabase RLS authorizes published media only.
  const upstream=await fetch(host+'/storage/v1/object/authenticated/guide31-media/'+path,{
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
