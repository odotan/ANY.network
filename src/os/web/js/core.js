// The catalog and everything worked out from it. Nothing about a system or a
// computer is written anywhere else: catalog.json is read by this page and by the engine.
import { emitter } from '../any-os/js/core/dom.js';

export const catalog = await (await fetch(new URL('../catalog.json', import.meta.url))).json();
export const NAME = catalog.name, VERSION = catalog.version;

/** What this kind of computer gives for a system: offer('pc', 'mac') is ANY OS Mac style. */
export function offer(kind, system) {
  const guest = catalog.offers[kind][system];
  return { system, guest, ...catalog.guests[guest] };
}
/** The small Linux that runs in the page itself. Only the preview has it. */
export const TINY = 'tiny';
export const versionName = (o, v) => v === TINY ? 'Tiny Linux' : o.versions.find(x => x[0] === v)?.[1].split(',')[0] ?? o.name;
/** Its full name, such as macOS Tahoe 26. */
export function fullName(o, v = o.versions[0]?.[0]) {
  if (v === 'file' || v === 'newest') return o.name;
  const n = versionName(o, v);
  return o.name === 'macOS' ? `macOS ${n}` : n;
}
/** The memory the computer keeps for itself, and what that leaves for other systems, in GB. */
export const own = c => c.memory < 6 ? c.memory - 1 : 4;
export const room = c => c.memory - own(c);
/** Some systems and some computers can't save a moment while the system is on. */
export const offForMoments = (o, c) => Boolean(c.offForMoments || o.offForMoments);
/** The memory a version can't do without. The engine checks the same number. */
export const least = (o, v) => Math.max(o.memory[0], o.needs?.[v] ?? 0);
/** The version offered first: on a small computer a light one, and none when nothing fits. */
export function firstVersion(o, computer) {
  const all = o.versions.map(v => v[0]).filter(v => o.name !== 'Linux' || v !== 'any-os-mac');
  return all.find(v => least(o, v) <= room(computer) / 2) ?? all.find(v => least(o, v) <= room(computer));
}
/** A fair share: enough to work well, and never more than half of the computer. */
export function share(o, computer, v) {
  const half = Math.floor(computer.memory / 2);
  return { memory: Math.max(least(o, v), Math.min(o.memory[1], half, room(computer))), disk: o.disk[1], cores: Math.max(2, Math.floor(computer.cores / 2)) };
}
/** How fast it is on this very computer: all the way only while its chip can be reached. */
export const workLevel = (o, computer) => computer.accel === 'tcg' ? 1 : o.work;
export const level = (kind, n) => catalog.levels[kind][n];
export { emitter };
