// The ways to a mailbox. Each has visit(ask) and one(ask), which answer {status, body}, and
// live(keys, heard, up), which stays on the line: heard(number) when something changed there, and
// up(true or false) when the line opens or drops.
// Another place for the scrambled things is one more function here, and nothing else changes.
import { toWire, fromWire } from '../mailbox/core.js';

/** A mailbox on the internet: Cloudflare, or anyone's own computer running mailbox/. */
export const online = address => {
  const talk = async (what, { box, ...ask }, raw) => {
    let r, bytes; try { r = await fetch(`${address}/${box}/${what}`, { method: 'POST', body: toWire(ask), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); bytes = new Uint8Array(await r.arrayBuffer()); } catch { throw new Error(LANG('There is no connection right now.')); }
    if (raw && r.ok) return { status: r.status, body: bytes };
    try { return { status: r.status, body: fromWire(bytes) }; } catch { throw new Error(r.status === 429 ? LANG('Too much was asked of it today.') : LANG('It doesn’t answer properly right now.')); }
  };
  const live = ({ box, pass }, heard, up) => {
    let s, again, beat, waits, wait = 5000, off = false;
    const dial = () => {
      if (off) return; s = new WebSocket(`${address.replace(/^http/, 'ws')}/${box}/live`, ['any-os', pass]);
      const me = s, gone = () => { if (me !== s) return; s = null; clearInterval(beat); clearTimeout(waits); up(false); if (!off) again = setTimeout(dial, wait); wait = Math.min(wait * 2, 900000); };
      me.onopen = () => { wait = 5000; up(true); beat = setInterval(() => { me.send('?'); clearTimeout(waits); waits = setTimeout(() => { me.close(); gone(); }, 10000); }, 60000); };
      me.onmessage = e => { clearTimeout(waits); if (e.data !== '!') heard(+e.data); }; me.onclose = me.onerror = gone;
    };
    dial(); return () => { off = true; clearTimeout(again); clearInterval(beat); clearTimeout(waits); s?.close(); };
  };
  return { address, visit: ask => talk('visit', ask), one: ask => talk('one', ask, true), live };
};
/** The preview's own mailbox, on the page around the two devices. */
export const nearby = page => ({ address: 'this page', visit: page.visit, one: page.one });
