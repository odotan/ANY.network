// One system: its share of the computer, what it shares, and saved moments.
import { h, fill, later } from '../../any-os/js/core/dom.js';
import { button, toggle } from '../../any-os/js/ui/parts.js';
import { ask } from '../../any-os/js/ui/dialog.js';
import { offer, fullName } from '../core.js';
import { mini } from '../mini.js';
import { line, sizes } from './setup.js';

const day = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function detailsSheet(app, system) {
  const { host } = app, c = host.computer, m = host.get(system), o = offer(c.kind, system), moments = h('div.group');
  const sized = {}, send = later(() => host.change(system, { ...sized }), 350);   // one change when the slider rests
  const flip = (key, label, note) => line(label, note, toggle(m[key], v => host.change(system, { [key]: v }), label));
  const draw = () => fill(moments, line('Saved moments', 'Save how everything is now, and go back to it any time.', button('Save now', async () => { const name = await ask({ icon: 'files', title: 'Name this moment', field: 'Before the update', yes: 'Save' }); if (name) { host.keep(system, name); draw(); } })),
    m.moments.map((x, i) => line(x.name, day(x.at), button('Go back', async () => { if (await ask({ icon: 'files', title: `Go back to “${x.name}”?`, text: 'What changed in this system since then is lost.', yes: 'Go back', risk: true })) { host.goBack(system, i); app.close(); } }))));
  draw();
  const name = fullName(o, m.version);
  app.open(name, h('div.split', h('div.left', mini(system), o.why && h('p', o.why), h('div.row', button(`Delete ${o.name}`, async () => { if (await ask({ icon: 'files', title: `Delete ${name}?`, text: 'Everything inside it is deleted too. Your own computer stays as it is.', yes: 'Delete', risk: true })) { host.remove(system); app.close(); } }, 'risk'))),
    h('div.stack', h('div.group', sizes(o, c, { ...m }, more => { Object.assign(sized, more); send(); }), m.state !== 'ready' && h('p.why', 'A new size counts from its next start.')),
      h('div.group', flip('clip', 'Copy and paste between them'), 'folder' in m && flip('folder', 'Share a folder', 'One folder that both can open.'), flip('sound', 'Sound')), moments)));
}
