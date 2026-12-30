// FM-1 בלי רשת. להעלות VERSION בכל פרסום, אחרת הטלפון לא רואה את השינוי.
const VERSION = "fm1-v1";
const FILES = ["./", "index.html", "app.css", "engine.js", "sounds.js", "guide.js", "app.js", "worker.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "fonts/arimo.woff", "fonts/heebo-hebrew.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.registration.active && new Promise(r => setTimeout(r, 5000))).then(() => self.skipWaiting())));
// מוחקים רק את המטמון שלנו: האפליקציות האחרות על אותו אתר שומרות את שלהן
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("fm1-") && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return; e.respondWith(caches.open(VERSION).then(c => c.match(r, { ignoreSearch: true })).then(h => h || fetch(r))); });
