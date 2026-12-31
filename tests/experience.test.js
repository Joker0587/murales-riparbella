import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm, rankNearby, formatDistance, collectionYear, filterCollection, passportProgress, formatTime } from '../src/utils/experience.js';
import { murals } from '../src/data/murals.js';

test('nearby ranking uses coordinates, excludes invalid items and does not mutate catalog', () => {
  const pos = { lat: 43.364712, lng: 10.600194 };
  const places = [{ key:'far',category:'food',lat:43.37,lng:10.6 },{key:'near',category:'murals',...pos},{key:'invalid',category:'food',lat:null,lng:10.6}];
  assert.deepEqual(rankNearby(pos,places).map(x=>x.key),['near','far']);
  assert.deepEqual(rankNearby(pos,places,'food').map(x=>x.key),['far']);
  assert.deepEqual(rankNearby(null,places),[]);
  assert.equal(places[0].distance,undefined);
  assert.equal(distanceKm(pos,pos),0);
  assert.ok(Math.abs(distanceKm({lat:0,lng:0},{lat:0,lng:1})-111.2)<0.2);
});
test('distance shows metres and localized kilometres', () => {
  assert.equal(formatDistance(.123,'it'),'123 m');
  assert.equal(formatDistance(1.25,'it'),'1,3 km');
  assert.equal(formatDistance(1.25,'en'),'1.3 km');
});
test('collections retain all original IDs and identify five 2026 works without fabricated artist names', () => {
  assert.equal(murals.length,18);
  assert.equal(filterCollection(murals).length,18);
  assert.equal(filterCollection(murals,{year:'2026'}).length,5);
  assert.deepEqual(filterCollection(murals,{project:'fiabe2026'}).map(x=>x.id),filterCollection(murals,{year:'2026'}).map(x=>x.id));
  assert.equal(collectionYear(murals.find(x=>x.id==='gioia')),'2020');
  assert.equal(filterCollection(murals,{project:'fiabe2026',artist:'Giò Pistone'}).length,0);
  assert.ok(filterCollection(murals,{query:'La Gioia'}).some(x=>x.id==='gioia'));
});
test('passport progress ignores duplicate and unknown visited IDs', () => {
  assert.deepEqual(passportProgress(murals,['gioia','gioia','unknown']),{count:1,total:18,complete:false,percent:6});
  assert.equal(passportProgress(murals,murals.map(x=>x.id)).complete,true);
  assert.equal(passportProgress([],[]).complete,false);
});
test('audio time formatting handles unloaded, negative and long durations', () => {
  assert.equal(formatTime(NaN),'0:00');
  assert.equal(formatTime(-1),'0:00');
  assert.equal(formatTime(65.8),'1:05');
  assert.equal(formatTime(3600),'60:00');
});
