// A small drawer in this browser, for the files of the tiny Linux. It stays on this device.
const open = () => new Promise((yes, no) => { const r = indexedDB.open('any-os', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
async function ask(mode, act) {
  const db = await open();
  try { return await new Promise((yes, no) => { const t = db.transaction('files', mode), r = act(t.objectStore('files')); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
export const keep = (name, value) => ask('readwrite', s => s.put(value, name));
export const kept = name => ask('readonly', s => s.get(name));
export const drop = name => ask('readwrite', s => s.delete(name));
