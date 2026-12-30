import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVisit, usableFix, nearbyDiscovery, toggleFavorite, visitMilestones } from '../src/utils/interactive.js';
const murals = [{id:'a',lat:43.364,lng:10.6},{id:'b',lat:43.365,lng:10.6},{id:'c',lat:43.366,lng:10.6}];
const items = murals.map(m => ({...m,key:'mural-'+m.id,sourceId:m.id,category:'murals'})).concat([{key:'beyond-test',category:'beyond',lat:43.3641,lng:10.6},{key:'food-test',category:'food',lat:43.364,lng:10.6}]);
const now = 100000;
const fix = {lat:43.364,lng:10.6,accuracy:10,timestamp:now};
test('manual visit follows catalogue order, skips visited and finishes without wraparound', () => {
  assert.equal(nextVisit(murals,[]).id,'a');
  assert.equal(nextVisit(murals,['a','c']).id,'b');
  assert.equal(nextVisit(murals,['a','b','c']),null);
});
test('nearest selection is explicit; a preferred unvisited mural stays selected', () => {
  assert.equal(nextVisit(murals,[],null,murals[2]).id,'c');
  assert.equal(nextVisit(murals,[],'b',murals[2]).id,'b');
  assert.equal(nextVisit(murals,['b'],'b').id,'a');
});
test('rejects imprecise, invalid, stale and future GPS fixes', () => {
  assert.equal(usableFix(fix,now),true);
  for (const bad of [{accuracy:51},{timestamp:now-60001},{timestamp:now+6000},{lat:91},{lng:181},{accuracy:-1},{lat:NaN}]) assert.equal(usableFix({...fix,...bad},now),false);
});
test('alerts only for eligible nearby discoveries once, not food or visited murals', () => {
  assert.equal(nearbyDiscovery(fix,items,[],new Set(),now).key,'mural-a');
  assert.equal(nearbyDiscovery(fix,items,['a'],new Set(),now).key,'beyond-test');
  assert.equal(nearbyDiscovery(fix,items,['a'],new Set(['beyond-test']),now),null);
  assert.equal(nearbyDiscovery({...fix,accuracy:99},items,[],new Set(),now),null);
});
test('favourites are toggled without mutating state and unknown IDs are ignored', () => {
  const valid=['mural-a','beyond-test'], ids=['mural-a'];
  assert.deepEqual(toggleFavorite(ids,'beyond-test',valid),valid);
  assert.deepEqual(toggleFavorite(ids,'mural-a',valid),[]);
  assert.equal(toggleFavorite(ids,'bad',valid),ids);
  assert.deepEqual(ids,['mural-a']);
});
test('milestones scale with catalogue size and contain no duplicates', () => {
  assert.deepEqual(visitMilestones(18),[1,9,18]);
  assert.deepEqual(visitMilestones(1),[1]);
  assert.deepEqual(visitMilestones(0),[]);
});
