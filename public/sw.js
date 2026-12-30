// The Vite build replaces these values with the release identifier and hashed assets.
const BUILD_ID = 'development';
const BUILD_ASSETS = [];
const PREFIX = 'riparbella-';
const SHELL = PREFIX + BUILD_ID + '-shell';
const IMAGES = PREFIX + BUILD_ID + '-images';
const CORE = ['/', '/manifest.webmanifest', '/pwa-icon.svg', ...BUILD_ASSETS];
const MAX_IMAGES = 80;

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
      name.startsWith(PREFIX) && name !== SHELL && name !== IMAGES
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function canCache(response) {
  return response.status === 200 && !response.headers.get('Cache-Control')?.includes('no-store');
}

async function storeImage(cache, request, response) {
  try {
    await cache.put(request, response);
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map(key => cache.delete(key)));
  } catch {
    // Storage quota or private browsing must not break the network response.
  }
}

async function navigation(request) {
  try {
    // Do not cache an error response or a navigation to a different application.
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.status < 500) return response;
  } catch {
    // Fall back to the coherent, versioned shell.
  }
  const offline = await (await caches.open(SHELL)).match('/');
  return offline || new Response('Guida non disponibile offline / Guide unavailable offline', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Audio range requests, APIs and third-party tiles must not be cached here.
  if (request.headers.has('Range') || url.pathname.startsWith('/audio/')) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(navigation(request));
    return;
  }
  if (BUILD_ASSETS.includes(url.pathname) || ['/manifest.webmanifest', '/pwa-icon.svg'].includes(url.pathname)) {
    event.respondWith((async () => {
      const current = await (await caches.open(SHELL)).match(request);
      return current || fetch(request);
    })());
    return;
  }
  if (url.pathname.startsWith('/images/')) {
    event.respondWith((async () => {
      // Versioned WebP derivatives are immutable for this release. Original
      // photos stay network-first to preserve fresh source images.
      let cache;
      try { cache = await caches.open(IMAGES); } catch { return fetch(request); }
      if (url.pathname.startsWith('/images/optimized/') && url.searchParams.has('v')) {
        const existing = await cache.match(request).catch(() => undefined);
        if (existing) return existing;
      }
      try {
        const response = await fetch(request);
        if (canCache(response)) {
          const pending = storeImage(cache, request, response.clone());
          // Do not block photo rendering on an IndexedDB/cache write.
          event.waitUntil(pending);
        }
        if (response.ok || response.status < 500) return response;
      } catch {
        // Use the last successful image when offline.
      }
      return (await cache.match(request).catch(() => undefined)) || new Response('', { status: 503 });
    })());
  }
});
