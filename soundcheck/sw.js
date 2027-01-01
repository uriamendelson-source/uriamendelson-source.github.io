// Service worker: makes סאונדצ'ק (ביט + אוזן) work offline.
// Bump VERSION on every deploy: since v15 the pages come from the cache too, so without a new VERSION a phone never sees the change.
const VERSION = "soundcheck-v29";
const FILES = ["./", "index.html", "beat.html", "ear.html", "drums.html", "drums.js", "frame.js", "settings.js", "kit.js", "runs.js", "lines.js", "voices.js", "twin.js", "modes.js", "sync.js", "shared.js", "parts.js", "home.js", "disc.js", "covers.js", "names.js", "disc.css", "icons.js", "frame.css", "ui.css", "play.css", "parts.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "../design.css", "../fonts/arimo.woff", "../fonts/heebo-hebrew.woff2",
  ...[629173, 548260, 574346, 444443, 705257].map(n => `loops/${n}.m4a`)];

self.addEventListener("install", e => {
  // cache:"reload" skips the browser's HTTP cache, so a fresh install never stores a stale copy of a shared file (design.css)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"}))))
    // עדכון: מחכים שהדף הפתוח יסיים להיטען, אחרת הוא מקבל קבצים משתי גרסאות (קרה בבמה MA, 29.12)
    .then(() => self.registration.active && new Promise(r => setTimeout(r, 5000))).then(() => self.skipWaiting()));
});
// Delete only our own old caches: the other apps on this site (beat, ear, stage, play) keep theirs.
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("soundcheck-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cache first for everything, pages included (24.12). Before v15 pages waited for the network with no time limit, and a connection
// that did not answer (captive WiFi, weak signal) left a blank screen. Updates still arrive: the browser checks sw.js by itself on every
// visit, the new version installs in the background, and beat.html / ear.html reload once if you are still on the home screen.
// Look only in OUR cache: /design.css and /fonts/ are shared, and caches.match() searches every app's cache on the site,
// oldest first, so it returned the old design.css that /beat/ (beat-v12) had saved. (3.12)
const mine = (req, opts) => caches.open(VERSION).then(c => c.match(req, opts));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    const key = url.origin + url.pathname; // beat.html and ear.html are cached separately (the old apps cached every page as index.html)
    e.respondWith(mine(key).then(hit => hit || fetch(req).catch(() => mine("index.html"))));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(mine(req, {ignoreSearch: true}).then(hit => hit || fetch(req)));
  } else if (url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com")) {
    // fonts: cache after first load so they work offline too
    e.respondWith(mine(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
  }
});
