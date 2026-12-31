import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function worker() {
  const events = {};
  const removed = [];
  let installed = [];
  const cache = {
    addAll: async requests => { installed = Array.from(requests, request => request.url); },
    match: async path => path === '/' ? new Response('offline shell') : undefined
  };
  const self = {
    location: { origin: 'https://guide.test' },
    addEventListener: (name, handler) => { events[name] = handler; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} }
  };
  class LocalRequest extends Request {
    constructor(url, options) { super(new URL(url, self.location.origin), options); }
  }
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self, URL, Request: LocalRequest, Response,
    fetch: async () => { throw Error('offline'); },
    caches: {
      open: async () => cache,
      keys: async () => ['other-site-cache', 'riparbella-v2.6.1', 'riparbella-development-shell'],
      delete: async name => { removed.push(name); }
    }
  });
  const fetchEvent = request => {
    let result;
    events.fetch({ request, respondWith(promise) { result = promise; } });
    return result;
  };
  return { events, removed, fetchEvent, installed: () => installed };
}
test('PWA shell is installed and old guide caches only are removed', async () => {
  const w = worker();
  let completion;
  w.events.install({ waitUntil(value) { completion = value; } });
  await completion;
  assert.deepEqual(w.installed(), ['https://guide.test/', 'https://guide.test/manifest.webmanifest', 'https://guide.test/pwa-icon.svg']);
  w.events.activate({ waitUntil(value) { completion = value; } });
  await completion;
  assert.deepEqual(w.removed, ['riparbella-v2.6.1']);
});
test('PWA does not intercept APIs, audio ranges or third-party requests', () => {
  const w = worker();
  for (const url of ['/api/counter', '/audio/it/gioia.mp3', 'https://tile.openstreetmap.org/a.png']) {
    assert.equal(w.fetchEvent(new Request(new URL(url, 'https://guide.test'))), undefined);
  }
  assert.equal(w.fetchEvent(new Request('https://guide.test/images/test.jpg', { headers: { Range: 'bytes=0-31' } })), undefined);
});
test('navigation falls back to the coherent shell when fetch fails', async () => {
  const w = worker();
  const response = await w.fetchEvent({ method: 'GET', url: 'https://guide.test/', mode: 'navigate', headers: new Headers() });
  assert.equal(await response.text(), 'offline shell');
});
