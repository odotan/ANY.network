// The mailbox: what a server does for ANY OS, and all it does. It holds scrambled things under
// scrambled names for whoever has the pass, and says what changed since last time. It never sees
// a phrase, a file, a name or a setting. This file holds the rules; where things are really kept
// (Cloudflare, a computer at home, the preview's own page) is given to it as `db`.
//   box: the room for one desktop. all: for every desktop together, given out in steps.
//   short: how many seconds a box lives that only hands a phrase over to a phone.
export const LIMITS = { item: 1_600_000, items: 200, page: 3_000_000, box: 500_000_000, all: 4_500_000_000, step: 5_000_000, short: 600 };
export const OK_ID = /^[0-9a-f]{40}$/, OK_PASS = /^[0-9a-f]{64}$/;
const no = (status, why) => ({ status, body: { why } });
const steps = size => Math.max(1, Math.ceil(size / LIMITS.step));

/**
 * One visit: put things in, take out what is new.
 * ask: { box, pass, since, put: [{ id, was, data, big }], drop: [id], erase, short, take }
 *   `was` is the number the sender last saw on that thing. When it has moved on, the sender has
 *   to look at the newer one first, so two devices never write over each other.
 *   `big` things are pieces of a picture or a film: they are only handed out one by one, when asked for.
 *   `short` makes a box that is gone after a few minutes, and `take` gets what is in it and erases it.
 * What was erased stays shut: a device that still knows the old phrase is told so, and can't fill it again.
 * The answer has `moved`, the newest number, when something in the box changed, so that other devices can be told.
 * db (all async): box(id) -> { pass, seq, size, until } | null, make(id, box) -> false when it is there already,
 *   claim(id, steps) -> false when there is no room for that many (0 gives all of it back), head(box, ids) -> { id: { seq, size } },
 *   write(box, rows, boxNow, seqBefore) -> false when somebody else was first, since(box, seq, room) -> { rows, cut },
 *   read(box, id) -> bytes, erase(box), shut(box) erases what is in it and keeps { pass, until: -1 }, sha(text)
 */
export async function visit(db, ask) {
  // Two devices can come in at the same moment. The later one then starts over with what the first one left.
  for (let turn = 0; turn < 6; turn++) { const r = await once(db, ask); if (r) return r; }
  return no(503, 'Too much at once. Try again.');
}
/** The box, unless its time is over. */
async function find(db, box) { const b = await db.box(box); if (!b?.until || b.until < 0 || b.until > Date.now()) return b; await db.erase(box); return null; }
async function once(db, ask) {
  const { box, pass, since = 0, put = [], drop = [], erase = false, short = false, take = false } = ask || {};
  if (!OK_ID.test(box) || !OK_PASS.test(pass)) return no(400, 'That isn’t a mailbox.');
  if (put.length > LIMITS.items || drop.length > LIMITS.items || ![...put, ...drop.map(id => ({ id }))].every(p => OK_ID.test(p.id))) return no(400, 'That can’t be put in.');
  if (put.some(p => !(p.data instanceof Uint8Array) || p.data.length > (short ? 1000 : LIMITS.item)) || short && put.length > 1) return no(413, 'One of these is too big.');
  const proof = await db.sha(pass); let b = await find(db, box), made = false;
  if (!b) {
    if (!put.length) return no(404, 'Nothing is kept under this phrase.');
    if (!short && !await db.claim(box, 1)) return no(507, 'There is no room for new desktops right now.');
    b = { pass: proof, seq: 0, size: 0, until: short ? Date.now() + LIMITS.short * 1000 : 0 }; if (!await db.make(box, b)) return null; made = true;
  }
  if (b.pass !== proof) return no(403, 'The pass doesn’t fit.');
  if (b.until < 0) return no(410, 'This phrase was changed or erased on another device.');
  if (erase) { if (b.until) await db.erase(box); else { await db.shut(box); await db.claim(box, 0); } return { status: 200, body: { erased: true }, moved: b.seq + 1 }; }
  if (take && b.until) { const { rows } = await db.since(box, 0, LIMITS.page); await db.erase(box); return { status: 200, body: { items: rows.map(({ id, seq, data }) => ({ id, seq, data })) }, moved: b.seq + 1 }; }
  if (b.until && !made && put.length) return no(403, 'The pass doesn’t fit.');
  const have = await db.head(box, [...put.map(p => p.id), ...drop]), took = {}, refused = [], rows = []; let { seq, size } = b;
  for (const p of put) {
    const old = have[p.id];      // what was dropped can be put in again
    if ((old?.size ? old.seq : 0) !== (p.was || 0)) { refused.push(p.id); continue; }
    size += p.data.length - (old?.size || 0);
    rows.push({ id: p.id, seq: ++seq, data: p.data, big: !!p.big }); took[p.id] = seq;
  }
  for (const id of drop) if (have[id]?.size) { size -= have[id].size; rows.push({ id, seq: ++seq, data: null, big: true }); }
  if (size > LIMITS.box && size > b.size) return no(507, 'This desktop’s room online is full.');
  if (!b.until && steps(size) !== steps(b.size) && !await db.claim(box, steps(size))) return no(507, 'There is no room left online right now.');
  if (rows.length && !await db.write(box, rows, { ...b, seq, size }, b.seq)) return null;
  const { rows: all, cut } = await db.since(box, since, LIMITS.page), items = all.filter(r => took[r.id] !== r.seq).map(({ id, seq, data }) => ({ id, seq, data }));
  return { status: 200, body: { made, took, refused, items, seq: cut ? all.at(-1).seq : seq, more: cut, size, room: LIMITS.box }, moved: rows.length ? seq : 0 };
}
/** One big thing by itself. */
export async function fetchOne(db, { box, pass, id }) {
  const b = OK_ID.test(box) && OK_ID.test(id) && await fits(db, box, pass);
  if (!b) return no(403, 'The pass doesn’t fit.');
  const data = await db.read(box, id);
  return data ? { status: 200, body: data } : no(404, 'It isn’t here.');
}
/** Whether this pass opens that box. */
export async function fits(db, box, pass) { const b = OK_PASS.test(pass) && await find(db, box); return !!b && b.until >= 0 && b.pass === await db.sha(pass); }

/** A mailbox in memory: for the preview and for tests. */
export function memory() {
  const boxes = new Map();
  return {
    claim: async () => true, box: async id => boxes.get(id)?.b || null, make: async (id, b) => { if (boxes.has(id)) return false; boxes.set(id, { b, rows: new Map() }); return true; },
    head: async (box, ids) => Object.fromEntries(ids.map(id => [id, boxes.get(box).rows.get(id)]).filter(x => x[1]).map(([id, r]) => [id, { seq: r.seq, size: r.data?.length || 0 }])),
    async write(box, rows, b, was) { const x = boxes.get(box); if (!x || x.b.seq !== was) return false; for (const r of rows) x.rows.set(r.id, r); x.b = b; return true; },
    async since(box, seq, room) { const rows = []; let n = 0; for (const r of [...boxes.get(box).rows.values()].filter(r => r.seq > seq && !r.big).sort((a, b) => a.seq - b.seq)) { n += r.data.length; if (rows.length && n > room) return { rows, cut: true }; rows.push(r); } return { rows, cut: false }; },
    erase: async box => { boxes.delete(box); }, shut: async box => { const x = boxes.get(box); x.rows.clear(); x.b = { ...x.b, seq: 0, size: 0, until: -1 }; },
    read: async (box, id) => boxes.get(box).rows.get(id)?.data || null,
    sha: async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join(''),
    /** What whoever runs it can see. */
    look: () => [...boxes].map(([id, x]) => ({ id, size: x.b.size, rows: [...x.rows.values()] })), empty: () => boxes.clear(),
  };
}

/** How a visit travels: a line of JSON with the sizes, then the scrambled bytes behind it. */
export function toWire(body) {
  const parts = [], out = JSON.stringify(body, (k, v) => v instanceof Uint8Array ? (parts.push(v), { bytes: v.length }) : v), head = new TextEncoder().encode(out);
  const all = new Uint8Array(4 + head.length + parts.reduce((n, p) => n + p.length, 0)); new DataView(all.buffer).setUint32(0, head.length); all.set(head, 4);
  let i = 4 + head.length; for (const p of parts) { all.set(p, i); i += p.length; } return all;
}
export function fromWire(all) {
  const n = new DataView(all.buffer, all.byteOffset, all.byteLength).getUint32(0); let i = 4 + n;
  // The parts come back in the order they went in, which is the order JSON is read in.
  const fill = v => { if (v && typeof v === 'object') { if (Number.isInteger(v.bytes) && Object.keys(v).length === 1) { const p = all.slice(i, i + v.bytes); if (p.length !== v.bytes) throw new Error('cut short'); i += v.bytes; return p; } for (const k in v) v[k] = fill(v[k]); } return v; };
  return fill(JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + n))));
}
