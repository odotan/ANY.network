// A new device without typing 13 words. The device that knows the phrase leaves it in the storage for a few
// minutes, scrambled with a key for one use, and shows that key as a code. The camera of the other device
// reads the code; the phrase is taken out once, and erased there. The storage sees neither of them.
import { keysOf, hide, seal, unseal, makeKey, keyText, fromKeyText, hex } from './phrase.js';
const SIGN = '#open=', LOOK = 2500;
const bytes = t => Uint8Array.from(t.match(/../g), x => parseInt(x, 16));

/** { url, stop() }; used(): the other device has it. over(): nobody came in time. */
export async function offer(storage, secret, { used, over }) {
  const key = makeKey(), keys = await keysOf(key), id = await hide(keys, 'phrase'), ask = more => storage.visit({ box: keys.box, pass: keys.pass, since: 0, ...more }), born = Date.now(); let t, off = false;
  const r = await ask({ short: true, put: [{ id, was: 0, data: await seal(keys, id, new TextEncoder().encode(hex(secret))) }] }); if (r.status !== 200) throw new Error(LANG(r.body?.why || 'Online storage doesn’t answer.'));
  const stop = () => { if (off) return; off = true; clearTimeout(t); ask({ erase: true }).catch(() => {}); };
  const look = async () => { if (off) return; if (Date.now() - born > 570000) { stop(); return over(); } try { if ((await ask({ since: 1e15 })).status === 404 && !off) { off = true; return used(); } } catch { /* the next look may get through */ } t = setTimeout(look, LOOK); };
  t = setTimeout(look, LOOK * 2); return { url: location.origin + location.pathname.replace(/index\.html$/, '') + SIGN + keyText(key), stop };
}
/** The key somebody came in with. It leaves the address at once, so that it isn't kept or passed on. */
export function arrived() { if (!location.hash.startsWith(SIGN)) return null; const t = location.hash.slice(SIGN.length); history.replaceState(null, '', location.pathname + location.search); return /^[\w-]{22}$/.test(t) ? t : null; }
export async function accept(storage, text) {
  try {
    const keys = await keysOf(fromKeyText(text)), r = await storage.visit({ box: keys.box, pass: keys.pass, take: true }), one = r.body?.items?.[0];
    if (r.status !== 200 || !one) return { ok: false, why: LANG('This code was used already, or its time is over. Make a new one, or log in with your phrase.') };
    return { ok: true, secret: bytes(new TextDecoder().decode(await unseal(keys, one.id, one.data))) };
  } catch (e) { return { ok: false, why: e.message }; }
}
