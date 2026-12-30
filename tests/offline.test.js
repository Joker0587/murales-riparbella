import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import vm from 'node:vm';
import { catalogMedia, buildOfflineManifest } from '../scripts/offline-manifest.mjs';

const origin='https://guide.test';
const files=[
  {path:'/images/optimized/photo.jpg.640.webp',group:'photos',bytes:4},
  {path:'/audio/it/test.mp3',group:'it',bytes:6},
  {path:'/audio/en/test.mp3',group:'en',bytes:6}
];
function worker(manifest=files) {
  const events={}, stores=new Map(), calls=[];
  let fail=null, offline=false;
  const key=request=>new URL(typeof request==='string'?request:request.url,origin).href;
  const cache=async name=>{
    if(!stores.has(name))stores.set(name,new Map());
    const entries=stores.get(name);
    return {keys:async()=>[...entries.keys()].map(url=>new Request(url)),match:async r=>entries.get(key(r))?.clone(),
      put:async(r,response)=>entries.set(key(r),response.clone()),delete:async r=>entries.delete(key(r))};
  };
  class LocalRequest extends Request {constructor(url,options){super(new URL(url,origin),options);}}
  const self={location:{origin},addEventListener:(name,fn)=>events[name]=fn};
  vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8').replace('const PACK_FILES = [];','const PACK_FILES = '+JSON.stringify(manifest)+';'),{
    self, URL, Request:LocalRequest, Response, Headers, AbortController, DOMException,
    caches:{open:cache,delete:async name=>stores.delete(name)},
    fetch:async req=>{
      const path=new URL(req.url).pathname; calls.push(path);
      if(offline || path===fail) throw Error('network');
      const photo=path.startsWith('/images/');
      return new Response(photo?'abcd':'012345',{headers:{'Content-Type':photo?'image/webp':'audio/mpeg'}});
    }
  });
  const message=async(action,mode='it')=>{
    let done; const messages=[];
    events.message({data:{action,mode},ports:[{postMessage:data=>messages.push(data)}],waitUntil:p=>{done=p;}});
    await done; return messages;
  };
  const fetchEvent=(url,headers={})=>{let response;events.fetch({request:new Request(new URL(url,origin),{headers}),respondWith:p=>response=p,waitUntil:()=>{}});return response;};
  return {message,fetchEvent,calls,stores,cache,setFail:v=>fail=v,setOffline:v=>offline=v};
}
test('manifest inventories all catalog media and measures only existing files',async()=>{
  const media=catalogMedia();
  assert.equal(media.filter(x=>x.group==='photos').length,93);
  assert.equal(media.filter(x=>x.group==='it').length,13);
  assert.equal(media.filter(x=>x.group==='en').length,13);
  assert.equal(new Set(media.map(x=>x.path)).size,119);
  const dir=await mkdtemp(join(tmpdir(),'guide-pack-'));
  try{
    const path=join(dir,media[0].path.slice(1));await mkdir(dirname(path),{recursive:true});await writeFile(path,'test');
    const result=await buildOfflineManifest(dir);
    assert.equal(result[0].bytes,4);assert.equal(result.filter(x=>x.bytes>0).length,1);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('photo pack is reusable when adding either audio language; removal preserves shell',async()=>{
  const w=worker();
  const first=(await w.message('download','photos')).at(-1);
  assert.equal(first.complete,true);assert.equal(first.doneBytes,4);
  const second=await w.message('download','it');
  assert.equal(second[0].done,1);assert.equal(second.at(-1).doneBytes,10);assert.equal(second.at(-1).complete,true);
  assert.equal(w.calls.filter(x=>x===files[0].path).length,1);
  const full=(await w.message('download','all')).at(-1);assert.equal(full.storedBytes,16);
  await w.cache('riparbella-development-shell');
  const removed=(await w.message('remove','all')).at(-1);
  assert.equal(removed.done,0);assert.equal(removed.storedBytes,0);assert.ok(w.stores.has('riparbella-development-shell'));
});
test('saved photos disregard release query and cached audio supports Safari range requests offline',async()=>{
  const w=worker();await w.message('download','it');w.setOffline(true);
  assert.equal(await (await w.fetchEvent(files[0].path+'?v=release')).text(),'abcd');
  const path=files[1].path;
  for(const [range,expected,content] of [['bytes=0-1','bytes 0-1/6','01'],['bytes=-2','bytes 4-5/6','45'],['bytes=3-','bytes 3-5/6','345']]){
    const r=await w.fetchEvent(path,{Range:range});assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),expected);assert.equal(await r.text(),content);
  }
  assert.equal((await w.fetchEvent(path,{Range:'bytes=9-10'})).status,416);
  assert.equal(await (await w.fetchEvent(path)).text(),'012345');
  assert.equal(w.fetchEvent('https://tile.openstreetmap.org/a.png'),undefined);
  assert.equal(w.fetchEvent('/api/counter'),undefined);
});
test('missing files and incorrect lengths never mark a pack complete',async()=>{
  const w=worker([...files,{path:'/images/optimized/missing.webp',group:'photos',bytes:0}]);
  const missing=(await w.message('download','photos')).at(-1);
  assert.equal(missing.complete,false);assert.equal(missing.code,'MISSING');assert.equal(missing.missing,1);
  const bad=worker([{...files[0],bytes:5}]);
  const incomplete=(await bad.message('download','photos')).at(-1);
  assert.equal(incomplete.complete,false);assert.equal(incomplete.code,'DOWNLOAD');
});
test('failed download retains previous media and retries only missing files',async()=>{
  const w=worker();await w.message('download','photos');w.setFail(files[1].path);
  const failed=(await w.message('download','it')).at(-1);
  assert.equal(failed.complete,false);assert.equal(failed.done,1);
  w.setFail(null);assert.equal((await w.message('download','it')).at(-1).complete,true);
  assert.equal(w.calls.filter(x=>x===files[0].path).length,1);
});
