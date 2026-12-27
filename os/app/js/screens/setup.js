// Setting a system up: one sheet with everything on it, already filled in.
import { h, fill } from '../../any-os/js/core/dom.js';
import { button, slider, seg } from '../../any-os/js/ui/parts.js';
import { glyph } from '../../any-os/js/art/glyphs.js';
import { catalog, offer, share, room, least, firstVersion, fullName } from '../core.js';
import { mini } from '../mini.js';

export const line = (label, note, ...control) => h('div.line', h('div', h('b', label), note && h('small', note)), h('div.ctl', control));

/** Memory and disk, used here and in the details of a system. */
export function sizes(o, c, at, onchange) {
  const one = (key, label, max, step) => {
    const out = h('output', `${at[key]} GB`), min = key === 'memory' ? least(o, at.version) : o[key][0];
    if (max <= min) return line(label, null, out);
    return line(label, null, slider({ min, max, step, value: at[key], label, onslide(v) { out.textContent = `${v} GB`; onchange({ [key]: v }); } }), out);
  };
  return [one('memory', 'Memory', Math.max(at.memory, room(c)), 1), one('disk', 'Disk, at most', Math.min(512, Math.floor(c.disk / 8) * 8), 8)];
}

export function setUpSheet(app, system) {
  const { host } = app, c = host.computer, o = offer(c.kind, system), first = firstVersion(o, c), plan = { version: first, file: null, ...share(o, c, first) }, group = h('div.group');
  const src = h('div.src'), go = button('Set up', () => { app.close(); host.setUp(system, plan); }, 'main big');
  const needs = () => o.get === 'file' || plan.version === 'file';
  const source = () => {
    go.disabled = needs() && !plan.file;
    if (!needs()) return fill(src, line(`From ${o.from}`, `It is downloaded for you, and checked.${o.first ? ` ${o.first}` : ''}`, glyph('check')));
    fill(src,
      o.page && line(`1. Get it from ${o.from}`, 'Free to download. It is one large file.', h('a.btn', { href: o.page, target: '_blank', rel: 'noopener' }, `Open ${o.from}`)),
      line(o.page ? '2. Give me the file' : 'Your file', plan.file ? `${plan.file.name}, ${plan.file.size}` : o.page ? 'Its name ends in .iso.' : o.ends ? `Its name ends in ${o.ends}.` : 'An installer (.iso), or a whole disk (.img or .qcow2).', button(plan.file ? 'Change' : 'Choose', async () => { plan.file = await host.chooseFile(system) || plan.file; source(); }, plan.file ? '' : 'main')));
  };
  const versions = o.versions.length > 1 && h('div.vers', { role: 'radiogroup', 'aria-label': 'Version' });
  const paint = () => { fill(group, sizes(o, c, plan, more => Object.assign(plan, more))); if (versions) fill(versions, o.versions.map(([id, t]) => {
    const [name, note] = t.split(', '), need = least(o, id), big = need > room(c);
    return h('button.ver', { type: 'button', role: 'radio', disabled: big, 'aria-checked': String(id === plan.version), onclick() { Object.assign(plan, { version: id, file: null }, share(o, c, id)); paint(); source(); } }, name, (big || note) && h('small', big ? `Needs ${need + 4} GB` : note));
  })); };
  paint(); source();
  app.open(`Set up ${catalog.systems.find(s => s.id === system).name}`, h('div.split', h('div.left', mini(system), h('h3', o.versions.length > 1 ? o.name : fullName(o)), o.why && h('p', o.why)),
    h('div.stack', versions, src, group, h('div.row', go))));
}
