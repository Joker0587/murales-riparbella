import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INTENT_KEY, INTENT_TTL, rememberIntent, takeCallback, authorizeEditor, sessionExpiry, validatePassword, updateRecoveredPassword} from '../src/admin-auth.js';
const now=1700000000000;
const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({exp:now/1000+3600})).toString('base64url')+'.abc';
const url='https://preview.example/admin.html?utm_source=x#access_token='+token+'&refresh_token=secret&token_type=bearer&type=magiclink';
function fixture(){
  const data=new Map(), history=[];
  return {storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},data,history:{replaceState:(...args)=>history.push(args)},calls:history};
}
test('callback consumes intent and clears URL and refresh token',()=>{
 const f=fixture();rememberIntent(f.storage,' A@example.com ',now);
 assert.deepEqual(takeCallback(url,f.history,f.storage,now),{token,email:'a@example.com',purpose:'magiclink'});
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

test('recovery callback requires recovery intent and consumes it',()=>{
 const f=fixture();rememberIntent(f.storage,'a@example.com',now,'recovery');
 assert.deepEqual(takeCallback(url.replace('magiclink','recovery'),f.history,f.storage,now),{token,email:'a@example.com',purpose:'recovery'});
 assert.equal(f.data.size,0);
 rememberIntent(f.storage,'a@example.com',now,'recovery');
 assert.ok(takeCallback(url,f.history,f.storage,now).error);
});
test('password confirmation and size validation',()=>{
 const good='a-long-new-password!';
 assert.doesNotThrow(()=>validatePassword(good,good));
 assert.throws(()=>validatePassword(good,'different'),/coincidono/);
 assert.throws(()=>validatePassword('short','short'),/12 caratteri/);
 assert.throws(()=>validatePassword('🦊'.repeat(19),'🦊'.repeat(19)),/72 byte/);
});
test('password change uses a verified recovery session and authenticated PUT only',async()=>{
 const calls=[];
 const req=async (...args)=>{calls.push(args);return args[0]==='/auth/v1/user'?{id:'u1',email:'a@example.com',email_confirmed_at:'confirmed'}:[{user_id:'u1'}];};
 const session={token,until:now+3600000,purpose:'recovery',email:'a@example.com'};
 const password='a-long-new-password!';
 await updateRecoveredPassword(req,session,password,password,now);
 assert.deepEqual(calls.map(c=>c[0]),['/auth/v1/user','/rest/v1/guide_editors?select=user_id','/auth/v1/user']);
 assert.deepEqual(calls[2],['/auth/v1/user',token,{password},'PUT']);
 calls.length=0;
 await assert.rejects(updateRecoveredPassword(req,{...session,purpose:'magiclink'},password,password,now),/scaduta/);
 await assert.rejects(updateRecoveredPassword(req,session,password,password,session.until),/scaduta/);
 await assert.rejects(updateRecoveredPassword(req,session,password,'mismatch',now),/coincidono/);
 assert.equal(calls.length,0);
 await assert.rejects(updateRecoveredPassword(async path=>path==='/auth/v1/user'?{id:'u1',email:'a@example.com',email_confirmed_at:'confirmed'}:[],session,password,password,now),/non autorizzato/);
});

import {authError} from '../src/cloud.js';
test('rate limit and bad credentials are explained without echoing provider data',()=>{
 assert.match(authError(429,'over_email_send_rate_limit'),/Limite temporaneo/);
 assert.match(authError(400,'invalid_credentials'),/password non valida/);
 assert.equal(authError(500,'private server data'),'Operazione non riuscita. Controlla i dati e riprova.');
});
