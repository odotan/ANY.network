// A pretend computer for the preview. It answers the same calls as live-host.js
// and downloads, installs and changes nothing.
import { catalog, emitter, offer, share, firstVersion, TINY } from './core.js';

const SAMPLES = {
  pc: { model: 'Desktop PC', chip: 'Intel Core i7', memory: 32, cores: 16, disk: 610 },
  // The one with 8 GB is sold too, so the preview shows both.
  'pc-arm': { model: 'Galaxy Book Go', chip: 'Snapdragon 7c Gen 2', memory: 4, cores: 8, disk: 60, os: 'windows', accel: 'tcg', careful: true },
  'mac-intel': { model: 'MacBook Pro 2018', chip: 'Intel Core i7', memory: 16, cores: 12, disk: 214 },
  'mac-apple': { model: 'MacBook Air', chip: 'M4', memory: 24, cores: 10, disk: 380 },
};
// Linux and Windows bring an installer of their own, which opens in the window.
const STEPS = { whole: ['Getting it from ', 'Installing', 'Almost ready'], installer: ['Getting it from ', 'Making room for it'], file: ['Reading your file', 'Making room for it'] };

export function demoHost() {
  const changed = emitter();
  let kind, own = {}, list = {}, timers = [];
  const stop = () => { timers.forEach(clearInterval); timers = []; };
  const machine = (system, more) => {
    const o = offer(kind, system), version = more.version || firstVersion(o, host.computer);
    return { system, state: 'ready', version, ...share(o, host.computer, version), clip: true, folder: false, sound: true, moments: [], ...more };
  };
  const set = (id, more) => { Object.assign(list[id], more); changed.emit(); };

  const host = {
    demo: true, changed, failed: emitter(),
    get computer() { const c = { kind, ...SAMPLES[kind], ...own }; return { ...c, offForMoments: c.accel === 'whpx' }; },
    get(system) { return list[system] || null; },
    get all() { return catalog.systems.map(s => list[s.id]).filter(Boolean); },
    habits: { battery: true, login: false },
    get place() { return { mac: '~/Library/Application Support/ANY OS', pc: 'AppData\\Roaming\\ANY OS' }[kind.slice(0, 3)] || 'AppData\\Roaming\\ANY OS'; },
    habit(more) { Object.assign(host.habits, more); },
    showFiles() {},
    get folder() { return { name: 'ANY OS shared', address: 'http://10.0.2.2:8123/k7tm2xqa/' }; },
    get inUse() { return host.all.filter(m => m.state === 'on').reduce((n, m) => n + m.memory, 0); },

    async chooseFile(system) { const o = offer(kind, system); return { name: o.file || 'linux.iso', size: 'sample file' }; },
    openPage() { /* the page's own link does it */ },
    setUp(system, plan) {
      const o = offer(kind, system), whole = !plan.file && (system === 'mac' || plan.version === 'any-os-mac'), steps = STEPS[plan.file ? 'file' : whole ? 'whole' : 'installer'].map((t, i) => !plan.file && !i ? t + o.from : t);
      list[system] = machine(system, { ...plan, installer: !whole, state: 'making', done: 0, step: steps[0] });
      changed.emit();
      const t = setInterval(() => {
        const m = list[system]; if (!m) return clearInterval(t);
        const done = Math.min(100, m.done + 2 + Math.random() * 3);
        if (done >= 100) { clearInterval(t); set(system, { state: 'ready', done: 100, step: '' }); host.start(system); } else set(system, { done, step: steps[whole ? (done < 45 ? 0 : done < 88 ? 1 : 2) : done < 85 ? 0 : 1] });
      }, 130);
      timers.push(t);
    },
    cancel(system) { delete list[system]; changed.emit(); },
    start(system) { set(system, { state: 'on' }); host.onopen?.(system); },
    show(system) { host.onopen?.(system); },
    pause(system) { set(system, { state: 'paused' }); },
    off(system) { set(system, { state: 'ready' }); host.onclose?.(system); },
    change(system, more) { set(system, more); },
    keep(system, name) { set(system, { moments: [{ name, at: Date.now() }, ...list[system].moments] }); },
    goBack(system, i) { set(system, { state: 'ready', moments: list[system].moments.slice(i) }); host.onclose?.(system); },
    /** Preview only: the Linux that runs in the page. */
    setTiny() { list.linux = machine('linux', { version: TINY, memory: 0 }); },
    fresh() { host.onfresh?.(); },
    /** Each press does what the start of Windows would have done. */
    speedUp(step) { Object.assign(own, { prepare: { speed: 'restart' }, restart: { speed: 'ready' }, try: { speed: 'works', accel: 'whpx' }, keep: { speed: '' } }[step]); changed.emit(); },
    remove(system) { delete list[system]; host.onclose?.(system); changed.emit(); },

    /** Preview only: another computer, empty or already in use. */
    become(k, used, memory) {
      stop(); catalog.systems.forEach(s => list[s.id] && host.onclose?.(s.id));
      kind = k; list = {}; own = k === 'pc-arm' ? { ...memory && { memory }, ...used && { accel: 'whpx' } } : {};
      host.setTiny();
      if (used) {
        const has = (system, more) => { if (firstVersion(offer(kind, system), host.computer)) list[system] = machine(system, more); };
        has('mac', { state: 'paused' });
        has('windows', { state: 'on', moments: [{ name: 'Fresh install', at: Date.now() - 864e5 * 6 }] });
      }
      changed.emit();
    },
  };
  return host;
}
