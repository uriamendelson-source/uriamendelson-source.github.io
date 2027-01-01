// Service worker: במה MA עובדת בלי רשת. מעלים את VERSION בכל פרסום, אחרת הטלפון נשאר על הקבצים הישנים.
// השם לא מתחיל ב-"stage-": ה-sw של הבמה הישנה מוחק כל מטמון שמתחיל כך.
const PREFIX = "mastage-", VERSION = PREFIX + "v21";
const FILES = ["./", "index.html", "app.css", "manifest.webmanifest", "icon-v2.svg", "icon-192-v2.png", "icon-512-v2.png", "icon-maskable-512-v2.png", "../fonts/arimo.woff", "../fonts/heebo-hebrew.woff2", "../fonts/heebo-latin.woff2",
  "data/fixtures.json", "data/rigs.json", "data/units.json", "data/book.json",
  ...["main", "align", "nav", "home", "play", "changed", "spot", "pins", "briefsheet", "session", "checks", "dom", "icons", "fixart", "book", "store", "stageview", "rig3d", "windows", "patchwin", "keypad",
    "show", "parser", "format", "lang", "patch", "programmer", "sequence", "playback", "fixtures", "dials", "stages"].map(n => `js/${n}.js`)];
const mine = () => caches.open(VERSION);

self.addEventListener("install", e => {
  e.waitUntil(mine().then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    // עדכון: מחכים שהדף הפתוח יסיים להיטען. החלפה באמצע מערבבת קבצים משתי גרסאות, והדף נתקע על "טוען..." (בטלפון, 29.12)
    .then(() => self.registration.active && new Promise(r => setTimeout(r, 5000))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// הכול מהמטמון קודם, גם הדף, ומהמטמון של האפליקציה הזו בלבד (לא של השכנות). עד v4 הדף חיכה לרשת בלי הגבלת זמן,
// ורשת שמחוברת ולא עונה השאירה מסך ריק. עדכון: הדפדפן בודק את sw.js בכל פתיחה, ו-main.js מרענן פעם אחת אם נמצאים בבית.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.url.startsWith(new URL("wall/", self.registration.scope).href)) return; // לקיר יש service worker ומטמון משלו
  if (req.mode === "navigate") e.respondWith(mine().then(c => c.match("index.html")).then(hit => hit || fetch(req)));
  else e.respondWith(mine().then(c => c.match(req)).then(hit => hit || fetch(req)));
});
