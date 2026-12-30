/* MessBook service worker — caches the app shell so the installed
   app opens offline. Mess data itself stays in localStorage.
   For a hosted folder / Netlify deploy this file must sit next to
   index.html (site root): a worker under assets/ is scoped to assets/
   and cannot control the app page. The paths below resolve either way. */
"use strict";
var CACHE = "messbook-v4";
var SCOPE = self.registration.scope;
var IN_ASSETS = /\/assets\/$/.test(SCOPE);
function url(p) { return new URL(p, SCOPE).href; }
var PAGE = url(IN_ASSETS ? "../index.html" : "index.html");
var CORE = [
  PAGE,
  url(IN_ASSETS ? "manifest.webmanifest" : "assets/manifest.webmanifest"),
  url(IN_ASSETS ? "icon-192.png" : "assets/icon-192.png"),
  url(IN_ASSETS ? "icon-512.png" : "assets/icon-512.png")
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () { /* optional file absent */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(PAGE, copy); });
        return res;
      }).catch(function () {
        return caches.match(PAGE).then(function (hit) {
          return hit || caches.match(req);
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok && new URL(req.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
