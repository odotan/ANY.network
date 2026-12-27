// The computer itself, whatever the style: its keys for sound and light, its time zone, and dark
// for the apps that are not ours. The same lines stand in ANY OS's part-shell.js; both styles can
// take them from one file once they stand in one there.
import { h } from '/js/core/dom.js';
import { settings } from '/js/core/settings.js';
import { glass } from '/js/ui/glass.js';
import { glyph } from '/js/art/glyphs.js';
import { shell } from '/js/shell/shell.js';
import { wm } from './wm.js';
import { system } from './system.js';

/* A small picture of how far sound or light went */
const osd = glass(h('div.osd', { 'aria-hidden': true })); let gone;
const level = (sign, now) => { osd.replaceChildren(glyph(sign), h('i', h('b', { style: { width: `${now}%` } }))); document.body.append(osd); clearTimeout(gone); gone = setTimeout(() => osd.remove(), 1400); };
const step = (id, by, sign) => { const v = Math.max(id === 'brightness' ? 1 : 0, Math.min(100, settings.get(id) + by)); settings.set(id, v); level(sign, v); };
const sound = by => { if (system.machine.muted) host.set('muted', false); step('volume', by, 'sound'); }, light = by => step('brightness', by, 'sun');
export const machineKeys = {
  louder: () => sound(6), quieter: () => sound(-6), mute: () => { const m = !system.machine.muted; host.set('muted', m); level('sound', m ? 0 : settings.get('volume')); },
  brighter: () => light(6), dimmer: () => light(-6), keysUp: () => host.set('keys', 1), keysDown: () => host.set('keys', -1),
};

/* A computer has to be told once which time zone it is in */
settings.on('zone', z => { if (z !== system.machine.zone) host.set('zone', z); });
if (/^(Etc\/)?(UTC|GMT|Universal)?$/.test(system.machine.zone || '')) setTimeout(() => shell.note('Is the clock right?', 'Tell this computer which time zone it is in.', 'settings', { acts: [['Set the time zone', () => wm.open('settings', 'dock')]] }), 9000);

/* Linux apps go light and dark with us */
const dark = () => host.set('dark', document.documentElement.dataset.mode === 'dark'); dark();
new MutationObserver(dark).observe(document.documentElement, { attributeFilter: ['data-mode'] });
