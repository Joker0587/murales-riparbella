import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INTENT_KEY, INTENT_TTL, rememberIntent, takeCallback, authorizeEditor, sessionExpiry} from '../src/admin-auth.js';
const now=1700000000000;
const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({exp:now/1000+3600})).toString('base64url')+'.abc';
const url='https://preview.example/admin.html?utm_source=x#access_token='+token+'&refresh_token=secret&token_type=bearer&type=magiclink';
function fixture(){
  const data=new Map(), history=[];
  return {storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},data,history:{replaceState:(...args)=>history.push(args)},calls:history};
}
test('callback consumes intent and clears URL and refresh token',()=>{
 const f=fixture();rememberIntent(f.storage,' A@example.com ',now);
 assert.deepEqual(takeCallback(url,f.history,f.storage,now),{token,email:'a@example.com'});
 assert.deepEqual(f.calls,[[null,'','/admin.html']]);assert.equal(f.data.has(INTENT_KEY),false);
});
test('callback without matching fresh intent rejected and scrubbed',()=>{
 const f=fixture();assert.ok(takeCallback(url,f.history,f.storage,now).error);
 rememberIntent(f.storage,'a@example.com',now);assert.ok(takeCallback(url,f.history,f.storage,now+INTENT_TTL).error);
 assert.equal(f.data.size,0);
});
test('reject other auth types, invalid tokens and provider errors',()=>{
 for(const bad of [url.replace('magiclink','recovery'),url.replace(token,'bad'), 'https://preview.example/admin.html#error=access_denied&error_description=private']){
   const f=fixture();rememberIntent(f.storage,'a@example.com',now);assert.ok(takeCallback(bad,f.history,f.storage,now).error);assert.equal(f.data.size,0);assert.equal(f.calls.length,1);
 }
});
test('normal visit does not consume valid intent',()=>{
 const f=fixture();rememberIntent(f.storage,'a@example.com',now);assert.equal(takeCallback('https://preview.example/admin.html',f.history,f.storage,now),null);assert.equal(f.data.size,1);
});
test('authorization requires server-confirmed identity and matching membership',async()=>{
 const user={id:'u1',email:'a@example.com',email_confirmed_at:'2026-01-01'};
 const req=(u,rows)=>async path=>path==='/auth/v1/user'?u:rows;
 assert.deepEqual(await authorizeEditor(req(user,[{user_id:'u1'}]),token,'a@example.com',now),{token,until:now+3600000});
 await assert.rejects(authorizeEditor(req(user,[]),token,'a@example.com',now),/non autorizzato/);
 await assert.rejects(authorizeEditor(req(user,[{user_id:'other'}]),token,'a@example.com',now),/non autorizzato/);
 await assert.rejects(authorizeEditor(req(user,[{user_id:'u1'}]),token,'b@example.com',now),/non corrispondente/);
 await assert.rejects(authorizeEditor(req({...user,email_confirmed_at:null},[{user_id:'u1'}]),token,'a@example.com',now),/non corrispondente/);
 await assert.rejects(authorizeEditor(async()=>{throw Error('Accesso negato')},token,'a@example.com',now),/Accesso negato/);
});
test('session expiration comes from token, not callback parameters',()=>{
 assert.equal(sessionExpiry(token,now),now+3600000);
 assert.throws(()=>sessionExpiry(token,now+3600000),/scaduta/);
 assert.throws(()=>sessionExpiry('bad',now),/scaduta/);
});
