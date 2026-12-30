// Only the /asr/ application shell is intercepted. No recordings, blob URLs,
// model files or other site pages are stored in this cache.
const prefix = 'english64-shell-';
const version = prefix + '48ea8ab6f2b55fec';
const files = ['./','index.html','app.js','style.css','worker.js','engine.js','bounded.js','music.js','follow.js','vocabulary.js',
  'levels.js','filter.js','model.json','capture.js','translate.js','example.wav',
  'credits.txt','../public/fonts/geist-latin-wght-normal.woff2',
  '../public/fonts/geist-mono-latin-wght-normal.woff2'];
const urls = new Set(files.map(f => new URL(f, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(c =>
    c.addAll([...urls].map(url => new Request(url, {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith(prefix) && k !== version) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') url.search = '';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const saved = await cache.match(url.href);
    if (saved) return saved;
    const response = await fetch(event.request);
    if (response.ok) await cache.put(url.href, response.clone()).catch(() => {});
    return response;
  })());
});
