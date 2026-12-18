// Mis Finanzas: abre sin conexión. La página va primero por la red (siempre la última versión) y, si no hay red,
// sale de la copia guardada. Los archivos de /assets llevan su huella en el nombre: se guardan y no cambian.
// Nunca toca /api (datos y sesión van siempre por la red).
// ponytail: los archivos de versiones viejas se quedan en la caché; sube CACHE para limpiarlos si crece demasiado.
const CACHE = 'mf-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
))

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (req.mode === 'navigate') {
    const key = url.pathname.endsWith('.html') ? url.pathname : '/'   // la app es una sola página; sin guardar la dirección con su consulta
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)) }
      return res
    }).catch(() => caches.match(key)))
    return
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
    return res
  })))
})
