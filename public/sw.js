// Service worker de Clienfy: la app abre sin conexión.
// Los datos (Firestore) los gestiona su propia caché local; aquí solo se guarda la «carcasa» de la web.
const CACHE = "clienfy-shell-v1";
const SCOPE = self.registration.scope;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([SCOPE, SCOPE + "manifest.webmanifest", SCOPE + "icons/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const sameOrigin = (u) => new URL(u).origin === location.origin;
const fontHost = (u) => /fonts\.(googleapis|gstatic)\.com$/.test(new URL(u).hostname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = req.url;

  // Navegación: red primero, y si no hay conexión, la página guardada
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((r) => { caches.open(CACHE).then((c) => c.put(SCOPE, r.clone())); return r; })
        .catch(() => caches.match(SCOPE).then((r) => r || Response.error()))
    );
    return;
  }
  // Archivos de la app y fuentes: los guardados primero, actualizando en segundo plano
  if (sameOrigin(url) || fontHost(url)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) caches.open(CACHE).then((c) => c.put(req, r.clone())); return r; }).catch(() => hit);
        return hit || net;
      })
    );
  }
  // Todo lo demás (Firebase, Google APIs…) pasa directo a la red
});
