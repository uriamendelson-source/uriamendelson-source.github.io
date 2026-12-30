// Taste service worker. Own cache only (prefix "taste-"). Bump VERSION on every deploy.
const VERSION = "taste-v15";
const FILES = ["./", "index.html", "app.js?v=13", "db.js", "nav.js", "capture.js", "capturesheet.js", "linkimage.js", "domains.js", "ui.js", "themes.js", "sources.js", "items.js", "shelf.js", "sort.js", "zip.js", "backup.js", "home.js", "check.js", "sync.js", "syncui.js", "shared.js", "taste.css?v=13", "../design.css", "../fonts/arimo.woff", "manifest.webmanifest", "icon-192-v2.png", "icon-512-v2.png"];

const mine = () => caches.open(VERSION);

// Minimal IndexedDB helper (the worker cannot import the page modules).
function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("taste", 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("items")) db.createObjectStore("items", { keyPath: "id" });
      if (!db.objectStoreNames.contains("images")) db.createObjectStore("images", { keyPath: "id" });
      if (!db.objectStoreNames.contains("pending")) db.createObjectStore("pending", { keyPath: "id" });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function savePending(rec) {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction("pending", "readwrite");
    tx.objectStore("pending").put(rec);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

self.addEventListener("install", e => {
  e.waitUntil(mine().then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    // Update: let the open page finish loading first, so files of two versions never mix.
    // Not when coming from v12 or older: that page draws nothing until this install ends, so waiting would only keep it empty.
    .then(() => caches.keys()).then(keys => {
      const from = keys.filter(k => k.startsWith("taste-v") && k !== VERSION).map(k => +k.slice(7));
      return from.length && Math.min(...from) >= 13 && new Promise(r => setTimeout(r, 5000));
    }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("taste-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.pathname === "/taste/share") {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const file = fd.get("image");
        await savePending({
          id: "p-" + Date.now(),
          at: Date.now(),
          title: fd.get("title") || "",
          text: fd.get("text") || "",
          url: fd.get("url") || "",
          fields: [...fd.keys()],
          file: file && file.size ? file : null,
          fileInfo: file && file.size ? { name: file.name, type: file.type, size: file.size } : null
        });
      } catch (err) {
        await savePending({ id: "p-" + Date.now(), at: Date.now(), error: String(err) });
      }
      return Response.redirect("/taste/?shared=1", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    // The page comes from the cache like every other file, so HTML, CSS and JS are always the same version.
    e.respondWith(mine().then(c => c.match("index.html")).then(hit => hit || fetch(req)));
    return;
  }
  // Only this app's cache: caches.match() would search neighbours' caches too.
  if (url.origin === location.origin) {
    e.respondWith(mine().then(c => c.match(req)).then(hit => hit || fetch(req)));
  }
});
