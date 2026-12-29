// The storage in a small SQL database: the one inside a Durable Object of Cloudflare, or SQLite on any computer.
// run(sql, args) -> rows; all([[sql, args], …]) does them together or not at all; claim: see core.js.
export const TABLES = [
  'CREATE TABLE IF NOT EXISTS boxes (id TEXT PRIMARY KEY, pass TEXT NOT NULL, seq INTEGER NOT NULL, size INTEGER NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS stays (box TEXT PRIMARY KEY, away INTEGER NOT NULL, seen INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS things (box TEXT NOT NULL, id TEXT NOT NULL, seq INTEGER NOT NULL, size INTEGER NOT NULL, big INTEGER NOT NULL, data BLOB, PRIMARY KEY (box, id), UNIQUE (box, seq))',
];
const bytes = d => d == null ? null : new Uint8Array(d);
export const sqlBox = ({ run, all, claim }) => ({
  sha, claim,
  box: async id => (await run('SELECT pass, seq, size, until, COALESCE(away, 0) AS away, COALESCE(seen, 0) AS seen FROM boxes LEFT JOIN stays ON box = id WHERE id = ?', [id]))[0] || null,
  async make(id, b) { try { await run('INSERT INTO boxes (id, pass, seq, size, until) VALUES (?, ?, 0, 0, ?)', [id, b.pass, b.until]); return true; } catch { return false; } },
  stay: async (box, away, seen) => { await run(...away ? ['INSERT INTO stays (box, away, seen) VALUES (?, ?, ?) ON CONFLICT (box) DO UPDATE SET away = excluded.away, seen = excluded.seen', [box, away, seen]] : ['DELETE FROM stays WHERE box = ?', [box]]); },
  /** The boxes that ask to be erased one day. */
  stays: async () => (await run('SELECT box FROM stays', [])).map(r => r.box),
  async head(box, ids) { const out = {}; for (let i = 0; i < ids.length; i += 80) { const some = ids.slice(i, i + 80); for (const r of await run(`SELECT id, seq, size FROM things WHERE box = ? AND id IN (${some.map(() => '?').join()})`, [box, ...some])) out[r.id] = { seq: r.seq, size: r.size }; } return out; },
  /** No two things of a box can have the same number, so when two devices write at once the database refuses the second. */
  async write(box, rows, b, was) {
    try { await all([...rows.map(r => ['INSERT INTO things (box, id, seq, size, big, data) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (box, id) DO UPDATE SET seq = excluded.seq, size = excluded.size, big = excluded.big, data = excluded.data', [box, r.id, r.seq, r.data?.length || 0, r.big ? 1 : 0, r.data]]), ['UPDATE boxes SET seq = ?, size = ? WHERE id = ? AND seq = ?', [b.seq, b.size, box, was]]]); return true; }
    catch (e) { if (/UNIQUE|constraint/i.test(e.message)) return false; throw e; }
  },
  async since(box, seq, room) {
    const heads = await run('SELECT id, seq, size FROM things WHERE box = ? AND seq > ? AND big = 0 ORDER BY seq LIMIT 401', [box, seq]); let n = 0, k = 0;
    while (k < heads.length && k < 400 && (k === 0 || n + heads[k].size <= room)) n += heads[k++].size;
    if (!k) return { rows: [], cut: false }; const last = heads[k - 1].seq;
    return { rows: (await run('SELECT id, seq, data FROM things WHERE box = ? AND seq > ? AND seq <= ? AND big = 0 ORDER BY seq', [box, seq, last])).map(r => ({ ...r, data: bytes(r.data) })), cut: k < heads.length };
  },
  read: async (box, id) => bytes((await run('SELECT data FROM things WHERE box = ? AND id = ?', [box, id]))[0]?.data),
  erase: async box => { await all([['DELETE FROM things WHERE box = ?', [box]], ['DELETE FROM stays WHERE box = ?', [box]], ['DELETE FROM boxes WHERE id = ?', [box]]]); },
  shut: async box => { await all([['DELETE FROM things WHERE box = ?', [box]], ['DELETE FROM stays WHERE box = ?', [box]], ['UPDATE boxes SET seq = 0, size = 0, until = -1 WHERE id = ?', [box]]]); },
});
export const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
