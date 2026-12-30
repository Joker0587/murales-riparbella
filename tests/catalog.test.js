import test from 'node:test';
import assert from 'node:assert/strict';
import {base,applyChanges,prepareChange,blank,keyFor} from '../src/catalog.js';
import {readSnapshot,saveSnapshot,SNAPSHOT_KEY} from '../src/guideSnapshot.js';
test('unmodified catalog equals original, IDs preserved',()=>{
 assert.deepEqual(applyChanges({}),base);
});
test('recognized fields only, no unlisted images or JS URLs or invalid coordinates',()=>{
 const result=applyChanges({murals:{gioia:{title:'Test',id:'evil',lat:1000,image:'https://example.com/a.jpg',audioIt:'https://example.com/a.mp3'}}});
 assert.equal(result.murals[0].title,'Test');assert.equal(result.murals[0].lat,base.murals[0].lat);assert.equal(result.murals[0].image,base.murals[0].image);assert.equal(result.murals[0].id,'gioia');assert.equal(result.murals[0].audioIt,base.murals[0].audioIt);
});
test('edit coordinates and regenerate food navigation; preserve all other records',()=>{
 const original=base.placesToEat[0],changes=prepareChange({changes:{}},'placesToEat',keyFor(original),{...original,lat:'43,365',name:'Test'});
 const catalog=applyChanges(changes);assert.equal(catalog.placesToEat[0].name,'Test');assert.equal(catalog.placesToEat[0].lat,43.365);assert.match(catalog.placesToEat[0].mapsUrl,/43.365/);assert.deepEqual(catalog.murals,base.murals);
});
test('new valid card needs real name and coordinates; preserve ID on edit',()=>{
 const id='cloud-12345678-1234-1234-1234-123456789abc',group='murals',draft={...blank(group),title:'Opera test',it:'Test IT',en:'Test EN',lat:'43.36',lng:'10.59'};
 assert.throws(()=>prepareChange({changes:{}},group,id,{...draft,lat:''}));
 const changes=prepareChange({changes:{}},group,id,draft);
 const next=applyChanges(changes).murals.at(-1);assert.equal(next.id,id);assert.deepEqual(next.tags,[]);
 assert.equal(applyChanges(prepareChange({changes},group,id,{...next,title:'Nuovo'})).murals.at(-1).title,'Nuovo');
});
test('bad cloud records are not rendered; malicious prototype and type fields ignored',()=>{
 const data=JSON.parse('{"murals":{"__proto__":{"title":"oops"},"gioia":{"tags":100,"title":null}},"added":{"murals":{"cloud-12345678-1234-1234-1234-123456789abc":{"title":"Invalid"}}}}');
 assert.deepEqual(applyChanges(data),base);
});
test('public snapshot persists only revision and content; malformed storage safe',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 assert.equal(saveSnapshot(storage,{revision:1,changes:{},access_token:'secret'}),true);
 assert.equal(memory.get(SNAPSHOT_KEY),'{"revision":1,"changes":{}}');assert.deepEqual(readSnapshot(storage),{revision:1,changes:{}});
 memory.set(SNAPSHOT_KEY,'bad');assert.equal(readSnapshot(storage),null);assert.equal(saveSnapshot(undefined,{revision:1,changes:{}}),false);
});
