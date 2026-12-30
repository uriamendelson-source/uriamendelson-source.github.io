// Service worker: הקיר עובד בלי רשת. מעלים את VERSION בכל פרסום, אחרת הטלפון נשאר על הקבצים הישנים.
// השם מתחיל ב-"wall-" ולא ב-"stage-" (ה-sw של הבמה הישנה מוחק כל מטמון שמתחיל כך). כל הנתיבים יחסיים, לקראת stage-ma/wall/.
const PREFIX = "wall-", VERSION = PREFIX + "v6";
const FILES = ["./", "index.html", "theme.css", "layout.css", "icon.svg", "fonts/arimo.woff", "fonts/OFL.txt", "vendor/HYDRA-LICENSE.txt", "vendor/hydra-synth-1.4.0.js",
  ...["levels", "engine", "audio", "parser", "domain-hydra", "domain-audio", "selftest", "start", "valuebox", "board", "app", "guess", "home", "editor"].map(n => `${n}.js`)];
const mine = () => caches.open(VERSION);

self.addEventListener("install", e => {
  e.waitUntil(mine().then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    // עדכון: מחכים 5 שניות שהדף הפתוח יסיים להיטען. החלפה באמצע מערבבת קבצים משתי גרסאות (קרה בבמה MA, 29.12)
    .then(() => self.registration.active && new Promise(r => setTimeout(r, 5000))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// הכול מהמטמון של הקיר קודם; מה שאין בו, מהרשת. ?test=1 מקבל את אותו דף
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(mine().then(c => c.match(req, { ignoreSearch: req.mode === "navigate" })).then(hit => hit || fetch(req)));
});
