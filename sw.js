// Sube este número cada vez que cambie algún archivo de la pantalla.
const CACHE = 'krea-pantalla-11';
const FILES = ['./', 'app.js', 'nube.js', 'app.css', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('krea-pantalla-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function recibir(req) {
  try {
    const f = await req.formData(), file = f.get('fichero');
    const text = file && typeof file !== 'string' ? await file.text() : String(f.get('text') || '');
    if (text) await (await caches.open('krea-buzon')).put('fichero', new Response(text));
  } catch (err) { /* la pantalla avisa de que no ha llegado nada */ }
  return Response.redirect('./?recibido=1', 303);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/recibir')) { e.respondWith(recibir(e.request)); return; }
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
