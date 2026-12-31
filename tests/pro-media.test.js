import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaPath,inspectFile,MEDIA_LIMIT} from '../src/pro-media.js';
import {base,prepareChange,applyChanges} from '../src/catalog.js';
const uuid='12345678-1234-1234-1234-123456789abc';
const url='/api/guide-media?path='+uuid+'.jpg';
test('media paths are limited to immutable UUIDs and the expected type',()=>{
 assert.equal(mediaPath(url,'image'),uuid+'.jpg');
 assert.equal(mediaPath(url,'audioIt'),null);
 for(const path of [url+'&evil=1',url.replace(uuid,'../private'),url.replace('jpg','svg'),'https://evil.com'+url])assert.equal(mediaPath(path,'image'),null);
 assert.equal(mediaPath('/api/guide-media?path='+uuid+'.mp3','audioEn'),uuid+'.mp3');
});
test('upload validates file type, signature and size',async()=>{
 const good=new Blob([Uint8Array.of(255,216,255,1,2)],{type:'image/jpeg'});
 assert.equal(await inspectFile(good,'image'),'jpg');
 await assert.rejects(inspectFile(good,'audioIt'),/Formato/);
 await assert.rejects(inspectFile(new Blob(['<html>'],{type:'image/jpeg'}),'image'),/contenuto/);
 await assert.rejects(inspectFile(new Blob([new Uint8Array(MEDIA_LIMIT+1)],{type:'image/jpeg'}),'image'),/4 MB/);
 assert.equal(await inspectFile(new Blob(['ID3abc'],{type:'audio/mpeg'}),'audioEn'),'mp3');
});
test('published catalog accepts controlled preview path without accepting arbitrary external paths',()=>{
 const mural=base.murals[0];
 const changes=prepareChange({changes:{}},'murals',mural.id,{...mural,image:url});
 assert.equal(applyChanges(changes).murals[0].image,url);
 assert.throws(()=>prepareChange({changes:{}},'murals',mural.id,{...mural,image:'https://example.com/image.jpg'}));
});
