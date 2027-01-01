// Service worker: deixa o app abrir sem internet.
// Arquivos do próprio app: busca a versão nova na internet primeiro e usa a cópia guardada só quando estiver offline.
const V = 'croche-v148';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'md.js', 'sync.js', 'reader.js', 'pdfconv.js', 'illus.js', 'news.js', 'i18n.js', 'en.js', 'es.js', 'zh.js', 'ru.js', 'ja.js', 'stock.js', 'measures.js', 'catalog.js', 'writer.js', 'filet.js', 'wrender.js', 'igimport.js', 'postimg.js', 'retro.js', 'chart.js', 'vendor/pdfmake/jspdf.umd.min.js', 'vendor/pdfmake/html2canvas-pro.min.js', 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs', 'manifest.webmanifest', 'icons/favicon-64.png', 'icons/mandala.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// toque na notificação do aviso de pausa: volta para o app
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./'))); });
// "Compartilhar" do Android (PDF do Samsung Notes, imagem, link): guarda e abre o app
function saveInbox(rec) {
  return new Promise((ok, bad) => {
    const o = indexedDB.open('mandalando-inbox', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('inbox', { keyPath: 'id' });
    o.onerror = () => bad(o.error);
    o.onsuccess = () => { const tx = o.result.transaction('inbox', 'readwrite'); tx.objectStore('inbox').put(rec); tx.oncomplete = () => { o.result.close(); ok(); }; tx.onerror = () => bad(tx.error); };
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share')) {
    e.respondWith((async () => {
      try {
        const f = await req.formData();
        const files = f.getAll('files').filter(x => x && typeof x === 'object' && x.size).map(x => ({ name: x.name, type: x.type, blob: x }));
        await saveInbox({ id: 'inbox', at: Date.now(), title: f.get('title') || '', text: f.get('text') || '', url: f.get('url') || '', files });
      } catch (err) { /* abre o app mesmo assim */ }
      return Response.redirect('./index.html?compartilhado=1', 303);
    })());
    return;
  }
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
