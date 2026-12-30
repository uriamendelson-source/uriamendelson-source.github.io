// הקיר עבר ל-stage-ma/wall/. ה-sw הזה רק מחליף את הישן: מוחק את המטמון שלו ("wall-"), מסיר את עצמו, וטוען מחדש את הדף,
// שמפנה לכתובת החדשה (redirect.js). להשאיר באוויר: טלפון עם ה-sw הישן צריך אותו כדי להתעדכן.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith("wall-")).map(k => caches.delete(k)));
  await self.clients.claim();
  const pages = await self.clients.matchAll({ type: "window" });
  await self.registration.unregister();
  pages.forEach(p => p.navigate(p.url).catch(() => {}));
})()));
