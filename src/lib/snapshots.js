// Copias automáticas locales (IndexedDB): una al día (la primera vez que abres la app), se conservan las últimas 10.
// Son una red de seguridad extra en ESTE dispositivo; la copia «de verdad» es la que descargas.
const DB = "clienfy-snapshots", STORE = "snaps", KEEP = 10;

const open = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE);
    const out = fn(s);
    t.oncomplete = () => { db.close(); res(out?.result); };
    t.onerror = () => { db.close(); rej(t.error); };
  });
};

export const listSnapshots = async (companyId) => {
  try {
    const all = await tx("readonly", (s) => s.getAll());
    return (all || []).filter((x) => x.companyId === companyId).sort((a, b) => b.at.localeCompare(a.at));
  } catch { return []; }
};
export const saveSnapshot = async (companyId, data, { manual = false } = {}) => {
  try {
    const mine = await listSnapshots(companyId);
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!manual && mine.some((x) => x.day === day && !x.manual)) return; // ya hay una de hoy
    const stamp = new Date().toISOString();
    const id = manual ? `${companyId}:m:${stamp}` : `${companyId}:${day}`;
    await tx("readwrite", (s) => s.put({ id, companyId, day, manual, at: stamp, counts: counts(data), data: JSON.parse(JSON.stringify(data)) }));
    for (const old of mine.slice(KEEP - 1)) await tx("readwrite", (s) => s.delete(old.id));
  } catch (e) { console.warn("Clienfy: no se pudo guardar la copia automática", e); }
};
export const counts = (d) => ({ clients: d.clients?.length || 0, products: d.products?.length || 0, invoices: d.invoices?.length || 0, quotes: d.quotes?.length || 0 });
