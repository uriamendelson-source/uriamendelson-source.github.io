// Service worker: makes במה work offline. Bump VERSION on every deploy so phones pick up the new files.
const VERSION = "stage-v18";
const FILES = ["./", "index.html", "../design.css", "../fonts/arimo.woff", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "vendor/hydra-synth-1.4.0.js", "rig3d.js", "vendor/three-0.187.0/three.module.js", "vendor/three-0.187.0/three.core.js", "vendor/three-0.187.0/OrbitControls.js"];

const mine = () => caches.open(VERSION);
self.addEventListener("install", e => {
  // cache:"reload" skips the browser HTTP cache, so a new version never stores a stale shared design.css (3.12)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("stage-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first for the page (so updates arrive), cache fallback when offline. Cache first for everything else.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); return res; })
      .catch(() => mine().then(c => c.match("index.html"))));
    return;
  }
  // Only this app's cache. caches.match() searches every app's cache on the site, and returns a neighbour's old copy of a shared file (design.css).
  if (url.origin === location.origin) {
    e.respondWith(mine().then(c => c.match(req)).then(hit => hit || fetch(req)));
  } else if (url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com")) {
    e.respondWith(mine().then(c => c.match(req)).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
  }
});
