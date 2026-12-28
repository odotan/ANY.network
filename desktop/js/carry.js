// The desktop as one file to carry over, scrambled with the phrase. It needs no internet, no
// server and nobody's permission: a USB stick or a mail to yourself is enough.
import { seal, unseal, keysOf } from './phrase.js';
const SIGN = new TextEncoder().encode('ANYOS1\n');
const num = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };

export async function wrap(store, keys) {
  const recs = [...store.recs.values()].filter(r => !r.k.startsWith('d/')).map(({ k, v, t }) => ({ k, v, t })), parts = [SIGN];
  const add = async (name, bytes) => { const b = await seal(keys, name, bytes); parts.push(num(b.length), b); };
  const used = new Set(recs.map(r => /^kept:(\w+)/.exec(r.v?.data || '')?.[1])), blobs = [...store.blobs].filter(([h]) => used.has(h));
  await add('carry list', new TextEncoder().encode(JSON.stringify({ recs, blobs: blobs.map(([h, b]) => [h, b.type]) })));
  for (const [h, b] of blobs) await add('carry ' + h, new Uint8Array(await b.arrayBuffer()));
  return new Blob(parts, { type: 'application/octet-stream' });
}
/** Reads it. Throws when the phrase isn't the one it was made with. */
export async function unwrap(file, secret) {
  const all = new Uint8Array(await file.arrayBuffer()), keys = await keysOf(secret); let i = SIGN.length;
  if (all.length < i + 4 || SIGN.some((b, j) => all[j] !== b)) throw new Error(LANG('That isn’t a desktop file from ANY OS.'));
  const next = async name => { const n = new DataView(all.buffer).getUint32(i); i += 4; const b = all.slice(i, i + n); i += n; return unseal(keys, name, b); };
  let list; try { list = JSON.parse(new TextDecoder().decode(await next('carry list'))); } catch { throw new Error(LANG('This phrase doesn’t open that file.')); }
  const blobs = []; for (const [h, type] of list.blobs) blobs.push([h, new Blob([await next('carry ' + h)], { type })]);
  return { recs: list.recs, blobs };
}
