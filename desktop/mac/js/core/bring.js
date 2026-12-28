// Files that come in from the real computer or phone: kept as they are, whatever they are.
import { files } from './files.js';
import { home } from './home.js';
import { shell } from '../shell/shell.js';
import { narrow } from '../shell/wm.js';

const TEXT = /\.(txt|md|csv|json|js|mjs|css|html?|py|c|h|cpp|go|rs|sh|ya?ml|xml|log|ini|toml)$/i, PICTURE = /^image\/(png|jpeg|webp|gif|avif|bmp)$/;
const MOST = 500e6;
/** list: File objects, or folders and files as a drop gives them. Says how many came in. */
export async function bringIn(list, folder) {
  let n = 0, late; const wait = setTimeout(() => { late = true; shell.note('Bringing your files in', 'You can go on working.', 'files', { brief: true }); }, 1500);
  const one = async (f, to) => {
    if (f.size > MOST) { shell.note(`“${f.name}” didn’t come in`, 'It is bigger than 500 MB.', 'files'); return; }
    if (f.size < 400000 && (TEXT.test(f.name) || /^text\//.test(f.type))) files.add(to, { name: f.name, kind: 'text', data: await f.text() });
    else {
      try { const hash = await home.keepFile(f); files.put(to, { name: f.name, kind: PICTURE.test(f.type) ? 'image' : 'file', data: 'kept:' + hash, size: f.size, type: f.type }); }
      catch { files.full?.(); shell.note(`“${f.name}” didn’t come in`, 'This browser has no room left for it.', 'files'); return; }
    }
    n++;
  };
  const walk = async (e, to) => {
    if (e.isFile) return one(await new Promise((ok, no) => e.file(ok, no)), to);
    const dir = files.add(to, { name: e.name, kind: 'folder' }).id, reader = e.createReader();
    for (;;) { const some = await new Promise((ok, no) => reader.readEntries(ok, no)); if (!some.length) return; for (const k of some) await walk(k, dir); }
  };
  try { for (const x of list) x.isDirectory || x.isFile ? await walk(x, folder) : await one(x, folder); } catch (e) { console.warn(e); }
  clearTimeout(wait); if (n) shell.note(n === 1 ? '1 file came in' : `${n} files came in`, `In ${files.get(folder)?.name || 'Desktop'}.`, 'files', { brief: true });
  if (n && !narrow() && home.home.mailbox && !home.home.signedIn && home.home.once('told')) setTimeout(() => shell.note('Only on this device so far', 'With a login, your files are saved online too.', 'welcome', { acts: [['Get my login', () => home.home.show('account')]] }), 2500);
  return n;
}
/** A drop: folders come whole. This has to be read at once, before the browser lets go of it. */
export const dropped = t => { const e = [...(t.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean); return e.length ? e : [...t.files]; };
export function pickFiles(folder) {
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.hidden = true; document.body.append(i);
  i.addEventListener('change', () => { bringIn([...i.files], folder); i.remove(); }); i.addEventListener('cancel', () => i.remove()); i.click();
}
/** Gives a file back to the computer or phone this runs on. */
export function saveOut(n) {
  const blob = n.data?.startsWith('kept:') ? home?.blob(n.data.slice(5)) : new Blob([n.data || ''], { type: 'text/plain' }); if (!blob) return shell.note('It isn’t here yet', 'It is still on its way from your other device.', 'files');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
