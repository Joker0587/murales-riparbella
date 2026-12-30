import test from 'node:test';
import assert from 'node:assert/strict';
import { readIds, readFontScale, clampFontScale, savePreference, muralIdFromHash } from '../src/utils/preferences.js';
import { murals } from '../src/data/murals.js';

const storage = value => ({ getItem: () => value });
test('restore only valid, unique ids; invalid and obsolete progress is ignored', () => {
  assert.deepEqual(readIds('x', ['a', 'b'], storage('["a","a","b","unknown",null,42]')), ['a','b']);
  for (const corrupt of ['null', '{}', 'true', '"abc"', '[', '123']) {
    assert.deepEqual(readIds('x', ['a'], storage(corrupt)), []);
  }
});
test('blocked storage has safe defaults and writes do not crash', () => {
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('quota'); } };
  assert.deepEqual(readIds('x',['a'],blocked), []);
  assert.equal(readFontScale(blocked), 1);
  assert.doesNotThrow(() => savePreference('x','[]',blocked));
});
test('font scale clamps valid numbers and repairs corrupted values', () => {
  assert.equal(readFontScale(storage('NaN')), 1);
  assert.equal(readFontScale(storage('Infinity')), 1);
  assert.equal(readFontScale(storage('')), 1);
  assert.equal(clampFontScale(8), 1.25);
  assert.equal(clampFontScale(0.5), 0.9);
});
test('valid shared hashes open existing murals only', () => {
  assert.equal(muralIdFromHash('#gioia', murals), 'gioia');
  assert.equal(muralIdFromHash('#mappa', murals), null);
  assert.equal(muralIdFromHash('#missing', murals), null);
});
test('catalog retains 18 markers, 13 bilingual audio pairs and 5 provisional works', () => {
  assert.equal(murals.length,18);
  assert.equal(new Set(murals.map(item=>item.id)).size,18);
  assert.equal(murals.filter(item=>item.pending).length,5);
  assert.equal(murals.filter(item=>item.audioIt && item.audioEn).length,13);
  assert.ok(murals.every(item=>Number.isFinite(item.lat) && Number.isFinite(item.lng)));
});
