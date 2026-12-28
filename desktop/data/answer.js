// One request from a desktop, answered. The same on Cloudflare and on a computer at home.
//   POST /BOX/visit   put things in, take out what is new
//   POST /BOX/one     one big thing by itself
import { visit, fetchOne, toWire, fromWire, LIMITS } from './core.js';
const OPEN = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400', 'cache-control': 'no-store' };
export const boxOf = request => /^\/([0-9a-f]{40})\//.exec(new URL(request.url).pathname)?.[1];
/** moved(number): something in the box changed. */
export async function answer(request, db, moved) {
  const say = (status, body) => new Response(body instanceof Uint8Array ? body : toWire(body), { status, headers: { ...OPEN, 'content-type': 'application/octet-stream' } });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: OPEN });
  const box = boxOf(request), what = new URL(request.url).pathname.slice(42); if (!box || request.method !== 'POST' || !['visit', 'one'].includes(what)) return new Response('Storage for ANY OS desktops. Everything in it is scrambled.', { status: 404, headers: OPEN });
  if (+request.headers.get('content-length') > LIMITS.item * 3) return say(413, { why: 'That is too much at once.' });
  let ask; try { ask = { ...fromWire(new Uint8Array(await request.arrayBuffer())), box }; } catch { return say(400, { why: 'That can’t be read.' }); }
  try { const r = await (what === 'one' ? fetchOne : visit)(db, ask); if (r.moved) moved?.(r.moved); return say(r.status, r.body); } catch (e) { console.error(e); return say(500, { why: 'Online storage has a fault.' }); }
}
