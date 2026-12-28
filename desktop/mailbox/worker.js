// The mailbox on Cloudflare. Each desktop is an object of its own with a small database in it,
// and one more object keeps count of the room they take together. Nothing is written down about
// who came: no addresses, no times, no logs.
import { DurableObject } from 'cloudflare:workers';
import { answer, boxOf } from './answer.js';
import { fits, LIMITS } from './core.js';
import { sqlBox, TABLES } from './sql.js';

export default {
  fetch(request, env) { const box = boxOf(request); return box && request.method !== 'OPTIONS' ? env.DESKTOP.get(env.DESKTOP.idFromName(box)).fetch(request) : answer(request); },
};

/** One desktop. An address that nobody uses leaves nothing behind: the tables come with the first thing put in. */
export class Desktop extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); const { sql } = ctx.storage, run = (q, args) => sql.exec(q, ...args).toArray(), there = () => run("SELECT 1 FROM sqlite_master WHERE name = 'boxes'", []).length;
    const db = sqlBox({ run: async (q, args) => run(q, args), all: async list => ctx.storage.transactionSync(() => { for (const [q, args] of list) run(q, args); }), claim: (box, steps) => env.ROOM.get(env.ROOM.idFromName('all')).claim(box, steps) });
    this.db = { ...db,
      box: async id => there() ? db.box(id) : null,
      async make(id, b) { for (const t of TABLES) run(t, []); if (b.until) await ctx.storage.setAlarm(b.until); return db.make(id, b); },
      async erase() { await ctx.storage.deleteAlarm(); await ctx.storage.deleteAll(); },
      async shut(id) { const { pass } = await db.box(id); await ctx.storage.deleteAll(); for (const t of TABLES) run(t, []); await db.make(id, { pass, until: -1 }); } };
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('?', '!'));
  }
  async fetch(request) {
    if (request.headers.get('upgrade') !== 'websocket') return answer(request, this.db, n => this.knock(n));
    // A device that stays on the line hears the newest number when something changes, and then comes to look.
    const pass = request.headers.get('sec-websocket-protocol')?.split(',')[1]?.trim();
    if (this.ctx.getWebSockets().length >= 40 || !await fits(this.db, boxOf(request), pass)) return new Response(null, { status: 403 });
    const { 0: theirs, 1: ours } = new WebSocketPair(); this.ctx.acceptWebSocket(ours);
    return new Response(null, { status: 101, webSocket: theirs, headers: { 'sec-websocket-protocol': 'any-os' } });
  }
  knock(n) { for (const s of this.ctx.getWebSockets()) try { s.send(String(n)); } catch { /* it just left */ } }
  webSocketMessage() { /* nobody has to say anything */ }
  webSocketClose(s) { try { s.close(); } catch { /* closed already */ } }
  /** The few minutes of a short box are over. */
  async alarm() { await this.ctx.storage.deleteAll(); }
}

/** How much room each desktop has taken, in steps, so that all of them together stay within what is free. */
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = (q, ...args) => ctx.storage.sql.exec(q, ...args).toArray(); this.sql('CREATE TABLE IF NOT EXISTS taken (box TEXT PRIMARY KEY, steps INTEGER NOT NULL)'); this.total = this.sql('SELECT COALESCE(SUM(steps), 0) AS n FROM taken')[0].n; }
  claim(box, steps) {
    const had = this.sql('SELECT steps FROM taken WHERE box = ?', box)[0]?.steps || 0, total = this.total - had + steps;
    if (steps > had && total * LIMITS.step > LIMITS.all) return false;
    if (!steps) this.sql('DELETE FROM taken WHERE box = ?', box); else if (steps !== had) this.sql('INSERT INTO taken VALUES (?, ?) ON CONFLICT DO UPDATE SET steps = excluded.steps', box, steps);
    this.total = total; return true;
  }
}
