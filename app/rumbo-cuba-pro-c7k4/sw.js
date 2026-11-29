/* Rumbo Cuba — Service Worker v1
   - El shell de la app se cachea para que Rumbo ABRA sin conexión.
   - Los tiles del mapa se buscan en TODAS las cachés de Rumbo (incluida
     "rumbo-cuba-pro-offline-v1", donde la app guarda el corredor de la ruta y las
     regiones descargadas) antes de ir a la red.
   - El HTML va red-primero para recibir actualizaciones cuando hay señal. */
var CACHE = "rumbo-cuba-pro-v2";
var OFFLINE = "rumbo-cuba-pro-offline-v1";
var SHELL = [
  "./",
  "./index.html",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./manifest.webmanifest",
  "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css",
  "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return fetch(u).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) {
        /* Se conservan la caché actual y la de mapas offline descargados */
        if (k !== CACHE && k !== OFFLINE && k.indexOf("rumbo-cuba-") === 0) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = e.request.url;

  // Navegación (el HTML): red primero; sin conexión, la copia en caché
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).then(function (r) {
        var cl = r.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, cl); });
        return r;
      }).catch(function () {
        return caches.match(e.request).then(function (h) { return h || caches.match("./index.html"); });
      })
    );
    return;
  }

  // Tiles, estilo, glifos y sprites: primero cualquier caché de Rumbo
  // (así sirven también las regiones descargadas), luego red rellenando.
  if (url.indexOf("tiles.openfreemap.org") >= 0) {
    e.respondWith(
      caches.match(e.request).then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (r) {
          if (r.ok) {
            var cl = r.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, cl); });
          }
          return r;
        });
      })
    );
    return;
  }

  // Resto (librerías versionadas y archivos propios): caché primero
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (r) {
        if (r.ok && (url.indexOf("unpkg.com") >= 0 || url.indexOf(self.location.origin) === 0)) {
          var cl = r.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, cl); });
        }
        return r;
      });
    })
  );
});
