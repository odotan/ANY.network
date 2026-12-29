// The storage on your own computer: node data/server.mjs [port] [file]. Needs only Node 22 or newer.
import http from 'node:http'; import { DatabaseSync } from 'node:sqlite';
import { answer } from './answer.js'; import { lapse } from './core.js';
import { sqlBox, TABLES } from './sql.js';
const [port = 8790, file = 'any-data.db'] = process.argv.slice(2), sq = new DatabaseSync(file); for (const t of TABLES) sq.exec(t);
const run = async (sql, args) => { const s = sq.prepare(sql); return /^SELECT/.test(sql) ? s.all(...args) : (s.run(...args), []); };
const db = sqlBox({ run, claim: async () => true, async all(list) { sq.exec('BEGIN'); try { for (const [sql, args] of list) sq.prepare(sql).run(...args); sq.exec('COMMIT'); } catch (e) { sq.exec('ROLLBACK'); throw e; } } });
// Twice a day: the desktops that nobody opened for as long as they asked for.
const look = async () => { for (const box of await db.stays()) await lapse(db, box); }; look(); setInterval(look, 43_200_000);
http.createServer(async (q, a) => {
  const parts = []; let n = 0; for await (const p of q) { n += p.length; if (n > 6e6) { a.writeHead(413).end(); return; } parts.push(p); }
  const r = await answer(new Request('http://box' + q.url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(parts) : undefined }), db);
  a.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
}).listen(+port, () => console.log(`Storage at http://localhost:${port}`));
