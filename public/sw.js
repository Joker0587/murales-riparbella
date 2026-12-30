// The Vite build injects release-specific byte sizes and hashed assets.
const BUILD_ID = 'development';
const BUILD_ASSETS = [];
const PACK_FILES = [];
const PREFIX = 'riparbella-';
const SHELL = PREFIX + BUILD_ID + '-shell';
const IMAGES = PREFIX + BUILD_ID + '-images';
const PACK = PREFIX + BUILD_ID + '-pack';
const CORE = ['/', '/manifest.webmanifest', '/pwa-icon.svg', ...BUILD_ASSETS];
const MAX_IMAGES = 80;
const mediaByPath = new Map(PACK_FILES.map(item => [item.path, item]));
let download = null;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(CORE.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name =>
      name.startsWith(PREFIX) && ![SHELL, IMAGES, PACK].includes(name)
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function canCache(response) {
  return response.status === 200 && !response.headers.get('Cache-Control')?.includes('no-store');
}
function selectedFiles(mode) {
  return PACK_FILES.filter(item => item.group === 'photos' || mode === 'all' || mode === item.group);
}
async function packStatus(mode) {
  const cache = await caches.open(PACK);
  const keys = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
  const files = selectedFiles(mode);
  const stored = PACK_FILES.filter(item => item.bytes > 0 && keys.has(item.path));
  const saved = files.filter(item => item.bytes > 0 && keys.has(item.path));
  return {
    version: BUILD_ID, mode, total: files.length, done: saved.length,
    totalBytes: files.reduce((sum,item) => sum + item.bytes,0),
    doneBytes: saved.reduce((sum,item) => sum + item.bytes,0),
    storedBytes: stored.reduce((sum,item) => sum + item.bytes,0),
    missing: files.filter(item => !item.bytes).length,
    complete: files.length > 0 && saved.length === files.length,
    busy: Boolean(download)
  };
}
async function saveMedia(cache, item, signal) {
  if (signal.aborted) throw new DOMException('Cancelled','AbortError');
  const response = await fetch(new Request(item.path, { cache: 'reload', signal }));
  const mime = response.headers.get('Content-Type') || '';
  if (!canCache(response) || !(item.group === 'photos' ? mime.startsWith('image/') : mime.startsWith('audio/') || mime.includes('octet-stream')))
    throw new Error('MEDIA_UNAVAILABLE');
  const blob = await response.blob();
  if (blob.size !== item.bytes) throw new Error('MEDIA_INCOMPLETE');
  if (signal.aborted) throw new DOMException('Cancelled','AbortError');
  await cache.put(item.path, new Response(blob, {headers: {'Content-Type': mime, 'Content-Length':String(blob.size)}}));
}
const send = (port, data) => { try { port.postMessage(data); } catch { /* closed tab */ } };
self.addEventListener('message', event => {
  const port = event.ports?.[0];
  const { action, mode } = event.data || {};
  if (!port || !['photos','it','en','all'].includes(mode)) return;
  event.waitUntil((async () => {
    try {
      if (action === 'status') { send(port,{type:'status', ...await packStatus(mode)}); return; }
      if (action === 'cancel') {
        download?.controller.abort(); send(port,{type:'cancel-requested'}); return;
      }
      if (action === 'remove') {
        if (download) { send(port,{type:'error',code:'BUSY'}); return; }
        await caches.delete(PACK); send(port,{type:'status', ...await packStatus(mode)}); return;
      }
      if (action !== 'download') return;
      if (download) { send(port,{type:'error',code:'BUSY'}); return; }
      const controller = new AbortController();
      download = {controller};
      let code = null;
      try {
        const cache = await caches.open(PACK);
        const files = selectedFiles(mode);
        const existing = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
        const queue = files.filter(item => item.bytes > 0 && !existing.has(item.path));
        let done = files.filter(item => item.bytes > 0 && existing.has(item.path)).length;
        let doneBytes = files.filter(item => item.bytes > 0 && existing.has(item.path)).reduce((sum,item)=>sum+item.bytes,0);
        const totalBytes = files.reduce((sum,item)=>sum+item.bytes,0);
        send(port,{type:'progress',done,doneBytes,total:files.length,totalBytes});
        // Only 3 full responses may be in flight, to bound memory and bandwidth.
        let failure = null;
        const run = async () => {
          while (queue.length && !controller.signal.aborted) {
            const item = queue.shift();
            try {
              await saveMedia(cache, item, controller.signal);
              done++; doneBytes += item.bytes;
              send(port,{type:'progress',done,doneBytes,total:files.length,totalBytes});
            } catch (error) {
              if (!controller.signal.aborted) failure = error;
              controller.abort();
            }
          }
        };
        await Promise.all([run(),run(),run()]);
        if (failure) code = failure.name === 'QuotaExceededError' ? 'QUOTA' : 'DOWNLOAD';
        else if (controller.signal.aborted) code = 'CANCELLED';
        else if (files.some(item => !item.bytes)) code = 'MISSING';
      } finally { download = null; }
      send(port,{type:'finished',code,...await packStatus(mode)});
    } catch (error) {
      send(port,{type:'error',code:error.name === 'QuotaExceededError' ? 'QUOTA' : 'DOWNLOAD'});
    }
  })());
});

async function storeImage(cache, request, response) {
  try {
    await cache.put(request, response);
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map(key => cache.delete(key)));
  } catch { /* quota or private browsing */ }
}
async function navigation(request) {
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.status < 500) return response;
  } catch { /* coherent shell when offline */ }
  return (await (await caches.open(SHELL)).match('/')) || new Response('Guida non disponibile offline / Guide unavailable offline', {
    status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}
  });
}
// Safari and other media engines request a byte range even from a cached track.
async function audioResponse(request, response) {
  const range = request.headers.get('Range');
  if (!range) return response;
  const blob = await response.blob();
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  const invalid = () => new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
  if (!match || (!match[1] && !match[2]) || size === 0) return invalid();
  let start, end;
  if (!match[1]) { const suffix = Number(match[2]); if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalid(); start = Math.max(0,size-suffix); end=size-1; }
  else { start = Number(match[1]); end = match[2] ? Math.min(Number(match[2]),size-1) : size-1; }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return invalid();
  return new Response(blob.slice(start,end+1),{status:206,headers:{
    'Content-Type':response.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+size,'Accept-Ranges':'bytes'
  }});
}
async function cachedMedia(path) {
  try { return await (await caches.open(PACK)).match(path); } catch { return undefined; }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/audio/')) {
    if (!mediaByPath.has(url.pathname)) return;
    event.respondWith((async () => {
      const cached = await cachedMedia(url.pathname);
      return cached ? audioResponse(request,cached) : fetch(request);
    })());
    return;
  }
  if (request.headers.has('Range')) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(navigation(request)); return;
  }
  if (BUILD_ASSETS.includes(url.pathname) || ['/manifest.webmanifest','/pwa-icon.svg'].includes(url.pathname)) {
    event.respondWith((async () => (await (await caches.open(SHELL)).match(request)) || fetch(request))()); return;
  }
  if (url.pathname.startsWith('/images/')) {
    event.respondWith((async () => {
      if (mediaByPath.has(url.pathname)) {
        const saved = await cachedMedia(url.pathname);
        if (saved) return saved;
      }
      let cache;
      try { cache = await caches.open(IMAGES); } catch { return fetch(request); }
      if (url.pathname.startsWith('/images/optimized/') && url.searchParams.has('v')) {
        const existing = await cache.match(request).catch(() => undefined);
        if (existing) return existing;
      }
      try {
        const response = await fetch(request);
        if (canCache(response)) event.waitUntil(storeImage(cache,request,response.clone()));
        if (response.ok || response.status < 500) return response;
      } catch { /* last successful image */ }
      return (await cache.match(request).catch(() => undefined)) || new Response('',{status:503});
    })());
  }
});
