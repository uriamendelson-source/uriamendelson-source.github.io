// Service worker: במה MA עובדת בלי רשת. מעלים את VERSION בכל פרסום, אחרת הטלפון נשאר על הקבצים הישנים.
// השם לא מתחיל ב-"stage-": ה-sw של הבמה הישנה מוחק כל מטמון שמתחיל כך.
const PREFIX = "mastage-", VERSION = PREFIX + "v4";
const FILES = ["./", "index.html", "app.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "../fonts/arimo.woff",
  "data/fixtures.json", "data/rigs.json", "data/units.json", "data/book.json",
  ...["main", "home", "play", "session", "checks", "dom", "icons", "fixart", "book", "store", "stageview", "windows", "patchwin", "keypad",
    "show", "parser", "format", "lang", "patch", "programmer", "sequence", "playback", "fixtures"].map(n => `js/${n}.js`)];
const mine = () => caches.open(VERSION);

self.addEventListener("install", e => {
  e.waitUntil(mine().then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// הדף: רשת קודם, ובלי רשת מהמטמון. כל השאר: מהמטמון של האפליקציה הזו בלבד (לא של השכנות).
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") e.respondWith(fetch(req).catch(() => mine().then(c => c.match("index.html"))));
  else e.respondWith(mine().then(c => c.match(req)).then(hit => hit || fetch(req)));
});
