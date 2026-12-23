// Offline support for دنيا الشموع.
// - Opens instantly from the saved copy (works with no internet).
// - In the background it downloads the newest index.html, so an upload to GitHub
//   shows up the next time the app is opened.
// - A missing optional file (an icon) never breaks the offline install.
const VERSION = 'dunya-v9';
const CORE = ['./index.html'];
const EXTRA = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const PAGE = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE.map(f => new Request(f, { cache: 'reload' })));                 // must succeed
    await Promise.allSettled(EXTRA.map(f => c.add(new Request(f, { cache: 'reload' })))); // best effort
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function refreshPage() {
  try {
    const res = await fetch(PAGE, { cache: 'reload' });            // full download, never a 304
    const html = res.ok ? await res.clone().text() : '';
    if (html.includes('</html>')) await (await caches.open(VERSION)).put(PAGE, res);  // only a complete page
  } catch {}                                   // no internet: keep the saved copy
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // the app page: saved copy right away, update it in the background
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const hit = await caches.match(PAGE);
      if (hit) { e.waitUntil(refreshPage()); return hit; }
      try { const res = await fetch(req); if (res.ok) (await caches.open(VERSION)).put(PAGE, res.clone()); return res; }
      catch { return new Response('<h1 dir="rtl" style="font-family:sans-serif;padding:24px">افتح التطبيق مرة وحدة وانت متصل بالإنترنت</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
    })());
    return;
  }

  // icons and other files: saved copy first, internet if missing
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) (await caches.open(VERSION)).put(req, res.clone());
      return res;
    } catch { return Response.error(); }
  })());
});
