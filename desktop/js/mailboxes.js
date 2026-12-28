// The ways to a mailbox. Each has visit(ask) and one(ask), and answers {status, body}.
import { toWire, fromWire } from '../mailbox/core.js';

/** A mailbox on the internet: Cloudflare, or anyone's own computer running mailbox/. */
export const online = address => {
  const talk = async (what, body, raw) => {
    const r = await fetch(address + what, { method: 'POST', body: toWire(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }), bytes = new Uint8Array(await r.arrayBuffer());
    return { status: r.status, body: raw && r.ok ? bytes : fromWire(bytes) };
  };
  return { address, visit: ask => talk('/visit', ask), one: ask => talk('/one', ask, true) };
};
/** The preview's own mailbox, on the page around the two devices. */
export const nearby = page => ({ address: 'this page', visit: page.visit, one: page.one });
