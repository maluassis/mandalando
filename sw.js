// Service worker: deixa o app abrir sem internet.
// Arquivos do próprio app: busca a versão nova na internet primeiro e usa a cópia guardada só quando estiver offline.
const V = 'croche-v13';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'md.js', 'sync.js', 'manifest.webmanifest', 'icons/favicon-64.png', 'icons/mandala.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.host === 'api.microlink.io') return; // prévia de links: sempre direto da internet
  if (url.origin === location.origin) {
    // inclui a abertura vinda do "Compartilhar" (index.html?url=...)
    const key = req.mode === 'navigate' ? 'index.html' : req;
    e.respondWith(fetch(req, { cache: 'no-cache' })
      .then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key, { ignoreSearch: req.mode === 'navigate' })));
    return;
  }
  // OneDrive, login da Microsoft e qualquer outra chamada: sempre direto da internet
  if (!['font', 'style', 'image'].includes(req.destination)) return;
  // fontes e imagens de fora: responde do cache e atualiza em segundo plano
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
