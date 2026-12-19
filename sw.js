// Offline support for the Nepal trip app. The cache name changes with every build.
const C = 'nepal-29eaae5a2d';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('nepal-') && k !== C && k !== 'nepal-img').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (r.mode === 'navigate') {
      // Fresh copy when the network is quick, the saved copy when it isn't. The fresh copy is saved even when
      // it arrives late, so a slow connection can't leave the phone on an old version (the update-notice loop).
      const f = new URL('./', location); f.searchParams.set('fresh', Date.now());
      const net = fetch(f, { cache: 'no-store' }).then(res => {
        if (res.ok) { const cp = res.clone(); return caches.open(C).then(c => Promise.all([c.put('./index.html', cp.clone()), c.put('./', cp)])).then(() => res); }
        return res;
      });
      e.waitUntil(net.catch(() => {}));
      e.respondWith(timeout(net.then(res => res.ok ? res.clone() : Promise.reject(new Error('bad'))), 6000)
        .catch(() => caches.match('./index.html').then(m => m || net)));
      return;
    }
    // Photos live in their own cache (filled by the page), so a new build doesn't download them again.
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok && u.pathname.includes('/img/')) { const cp = res.clone(); caches.open('nepal-img').then(c => c.put(r, cp)); }
      return res;
    })));
    return;
  }
  if (u.hostname.endsWith('googleapis.com') || u.hostname.endsWith('gstatic.com')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res;
    })));
  }
});
