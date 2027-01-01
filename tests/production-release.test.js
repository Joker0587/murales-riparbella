import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentMode,guideConfig,LEGACY_MEDIA,referencesMedia} from '../config/guide-environment.js';
import {productionSeed} from '../src/data/production-seed.js';
import {applyChanges} from '../src/catalog.js';
test('only main production and the named preview branches resolve to a data archive',()=>{
 assert.equal(deploymentMode({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main'}),'production');
 assert.equal(deploymentMode({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'release/v3.1-production'}),'preview');
 assert.equal(deploymentMode({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/v3.1-content-manager-pro'}),'preview');
 for(const e of [{},{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'main'},{VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'release/v3.1-production'}])assert.equal(deploymentMode(e),'disabled');
 assert.equal(deploymentMode({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'fix/v3.1.1-kofi'}),'preview');
 assert.equal(deploymentMode({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'fix/v3.1.1-kofi'}),'disabled');
 assert.equal(deploymentMode({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/v3.2-immersive-experience'}),'preview');
 assert.equal(deploymentMode({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'feature/v3.2-immersive-experience'}),'disabled');
 assert.notEqual(guideConfig('production').prefix,guideConfig('preview').prefix);
 assert.notEqual(guideConfig('production').bucket,guideConfig('preview').bucket);
 assert.notEqual(guideConfig('production').editors,guideConfig('preview').editors);
 assert.equal(guideConfig('disabled'),null);
});
test('approved fallback seed contains the published restaurant and only released legacy media',()=>{
 const card=applyChanges(productionSeed.changes).placesToEat.find(p=>p.name==='Papero in Cantina');
 assert.equal(card.phone,'0586 699332');
 assert.equal(card.image,'/api/guide-media?path='+LEGACY_MEDIA[0]);
 assert.equal(referencesMedia(productionSeed.changes,LEGACY_MEDIA[0]),true);
 assert.equal(referencesMedia({description:card.image},LEGACY_MEDIA[0]),false);
 assert.equal(referencesMedia({image:card.image+'x'},LEGACY_MEDIA[0]),false);
 assert.equal(referencesMedia(null,LEGACY_MEDIA[0]),false);
});
import mediaHandler from '../api/guide-media.js';
test('production media proxy uses live storage and checks live snapshot before legacy media',async()=>{
 const originalFetch=globalThis.fetch, savedEnv={VERCEL_ENV:process.env.VERCEL_ENV,VERCEL_GIT_COMMIT_REF:process.env.VERCEL_GIT_COMMIT_REF};
 process.env.VERCEL_ENV='production';process.env.VERCEL_GIT_COMMIT_REF='main';
 let urls=[],changes=productionSeed.changes;
 globalThis.fetch=async (url,options)=>{
  urls.push(url);
  if(url.includes('/rest/v1/'))return new Response(JSON.stringify([{changes}]),{status:200});
  return new Response(new Uint8Array([255,216,255,1]),{status:200,headers:{'Content-Length':'4'}});
 };
 try{
  const req=path=>({method:'GET',query:{path},headers:{}});
  const response=()=>({code:null,setHeader(){},status(code){this.code=code;return this;},end(){return this;},send(){return this;}});
  let res=response();await mediaHandler(req(LEGACY_MEDIA[0]),res);
  assert.equal(res.code,200);assert.match(urls[0],/guide31live_content/);assert.match(urls[1],/authenticated\/guide31-media\//);
  urls=[];changes={};res=response();await mediaHandler(req(LEGACY_MEDIA[0]),res);
  assert.equal(res.code,404);assert.equal(urls.length,1);
  urls=[];res=response();await mediaHandler(req('12345678-1234-1234-1234-123456789abc.jpg'),res);
  assert.equal(res.code,200);assert.match(urls[0],/authenticated\/guide31live-media\//);
  process.env.VERCEL_ENV='preview';process.env.VERCEL_GIT_COMMIT_REF='release/v3.1-production';
  urls=[];res=response();await mediaHandler(req(LEGACY_MEDIA[0]),res);
  assert.equal(res.code,200);assert.match(urls[0],/authenticated\/guide31-media\//);assert.equal(urls.length,1);
  process.env.VERCEL_GIT_COMMIT_REF='unknown';urls=[];res=response();await mediaHandler(req(LEGACY_MEDIA[0]),res);
  assert.equal(res.code,404);assert.equal(urls.length,0);
 }finally{
  globalThis.fetch=originalFetch;
  for(const [k,v] of Object.entries(savedEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
 }
});
