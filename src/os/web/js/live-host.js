// This computer. The engine does the work; this passes on what is pressed and
// hears what changed. demo-host.js answers the same calls for the preview.
import { catalog, emitter } from './core.js';

export async function liveHost() {
  const changed = emitter(), failed = emitter();
  let now = await (await fetch('/api/state')).json();
  const list = () => now.systems;
  // Only what this app can set up by now is offered.
  for (const [system, can] of Object.entries(now.able)) { const g = catalog.guests[catalog.offers[now.computer.kind][system]]; g.versions = g.versions.filter(([v]) => can.includes(v)); }
  const post = async (system, act, more = {}) => {
    const r = await fetch(`/api/${system}/${act}`, { method: 'POST', body: JSON.stringify(more) });
    if (!r.ok) { const why = (await r.json().catch(() => ({}))).error || 'The app has stopped.'; failed.emit(system, why); return false; }
    return true;
  };
  const feed = new EventSource('/api/changes');
  feed.onmessage = e => { now = JSON.parse(e.data); changed.emit(); };

  return {
    changed, failed,
    get computer() { return now.computer; },
    get: system => list()[system] || null,
    get all() { return catalog.systems.map(s => list()[s.id]).filter(Boolean); },
    get habits() { return now.habits; },
    get place() { return now.place; },
    habit: more => post('computer', 'habits', more),
    showFiles: () => post('computer', 'show-files'),
    get folder() { return now.folder; },
    get inUse() { return this.all.filter(m => m.state === 'on').reduce((n, m) => n + m.memory, 0); },
    async chooseFile() {
      const f = await (await fetch('/api/choose', { method: 'POST' })).json();
      return f.path ? { ...f, size: `${(f.bytes / 1e9).toFixed(1)} GB` } : null;
    },
    setUp: (system, plan) => post(system, 'set-up', { version: plan.version, memory: plan.memory, disk: plan.disk, cores: plan.cores, image: plan.file?.path || '' }),
    cancel: system => post(system, 'cancel'),
    start: system => post(system, 'start'),
    quit: async () => { const ok = await post('computer', 'quit'); if (ok) feed.close(); return ok; },
    speedUp: step => post('computer', 'speed-up', { step }),
    /** macOS on an Apple chip has a window of its own, which Apple's part draws. */
    show: system => catalog.guests[catalog.offers[now.computer.kind][system]].own ? post(system, 'show') : open(`run.html?${system}`, `any-${system}`, 'popup,width=1240,height=840'),
    pause: system => post(system, 'pause'),
    off: system => post(system, 'off'),
    change: (system, more) => post(system, 'change', more),
    keep: (system, name) => post(system, 'keep', { name }),
    goBack: (system, at) => post(system, 'go-back', { at }),
    remove: system => post(system, 'remove'),
    eject: system => post(system, 'eject'),
  };
}
