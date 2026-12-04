// IndexedDB: items, images (Blob), pending (shared, not yet saved). Same DB version as sw.js.
let dbp;
export function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open("taste", 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      ["items", "images", "pending"].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: "id" }); });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function run(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode);
    const out = fn(tx.objectStore(store));
    tx.oncomplete = () => res(out && "result" in out ? out.result : undefined);
    tx.onerror = () => rej(tx.error);
  });
}
export const getAll = store => run(store, "readonly", s => s.getAll());
export const get = (store, id) => run(store, "readonly", s => s.get(id));
export const put = (store, rec) => run(store, "readwrite", s => s.put(rec));
export const del = (store, id) => run(store, "readwrite", s => s.delete(id));
