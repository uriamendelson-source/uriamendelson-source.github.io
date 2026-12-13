// Service worker: makes סאונדצ'ק (ביט + אוזן) work offline. Bump VERSION on every deploy so phones pick up the new files.
const VERSION = "soundcheck-v14";
const FILES = ["./", "index.html", "beat.html", "ear.html", "modes.js", "sync.js", "shared.js", "icons.js", "ui.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "../design.css", "../fonts/arimo.woff"];

self.addEventListener("install", e => {
  // cache:"reload" skips the browser's HTTP cache, so a fresh install never stores a stale copy of a shared file (design.css)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting()));
});
// Delete only our own old caches: the other apps on this site (beat, ear, stage, play) keep theirs.
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("soundcheck-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first for pages (so updates arrive), cache fallback when offline. Cache first for everything else.
// Look only in OUR cache: /design.css and /fonts/ are shared, and caches.match() searches every app's cache on the site,
// oldest first, so it returned the old design.css that /beat/ (beat-v12) had saved. (3.12)
const mine = (req, opts) => caches.open(VERSION).then(c => c.match(req, opts));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    const key = url.origin + url.pathname; // beat.html and ear.html are cached separately (the old apps cached every page as index.html)
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key, copy)); return res; })
      .catch(() => mine(key).then(hit => hit || mine("index.html"))));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(mine(req, {ignoreSearch: true}).then(hit => hit || fetch(req)));
  } else if (url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com")) {
    // fonts: cache after first load so they work offline too
    e.respondWith(mine(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
  }
});
