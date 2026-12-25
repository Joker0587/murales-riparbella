import test from 'node:test';
import assert from 'node:assert/strict';
import { base, keyFor, applyChanges } from '../src/catalog.js';

test('La guida senza modifiche conserva tutte le schede e ha chiavi univoche', () => {
  assert.deepEqual(applyChanges({}), base);
  for (const items of Object.values(base)) assert.equal(new Set(items.map(keyFor)).size, items.length);
});
test('Aggiorna solo i campi consentiti e conserva gli ID dei progressi', () => {
  const guide = applyChanges({ murals: { gioia: { title: 'Prova', id: 'nuovo', lat: 0, image: 'javascript:void(0)' } } });
  assert.deepEqual(guide.murals[0], { ...base.murals[0], title: 'Prova' });
  assert.notEqual(base.murals[0].title, 'Prova');
});
