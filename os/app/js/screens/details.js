// One system: its share of the computer, what it shares, and saved moments.
import { h, fill, later } from '../../any-os/js/core/dom.js';
import { button, toggle } from '../../any-os/js/ui/parts.js';
import { ask } from '../../any-os/js/ui/dialog.js';
import { offer, fullName, room, least, offForMoments, TINY } from '../core.js';
import { mini } from '../mini.js';
import { line, sizes } from './setup.js';

const day = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The one that runs in the page has no share of the computer to set, only files to keep. */
function tinySheet(app, system) {
  const { host } = app, c = host.computer, o = offer(c.kind, system), can = o.versions.filter(([v]) => v !== 'any-os-mac' && v !== 'file' && least(o, v) <= room(c)).map(([, t]) => t.split(',')[0]);
  app.open('Tiny Linux', h('div.split', h('div.left', mini(system)), h('div.stack',
    h('p', 'A real Linux, as small as it gets. It runs inside this page, slower than in the app, and has words only: no pictures and no internet.'),
    h('div.group', line('Your files stay in this browser', 'What you save in its home folder is here again next time, on this device only. Nothing is sent to us.',
      button('Start fresh', async () => { if (await ask({ icon: 'files', title: 'Start fresh?', text: 'The files you saved in the tiny Linux are deleted from this browser.', yes: 'Start fresh', risk: true })) { host.fresh(system); app.close(); } }))),
    h('p.why', `In the app this computer can also run ${can.slice(0, -1).join(', ')} or ${can.at(-1)}.`))));
}

export function detailsSheet(app, system) {
  if (app.host.get(system)?.version === TINY) return tinySheet(app, system);
  const { host } = app, c = host.computer, m = host.get(system), o = offer(c.kind, system), moments = h('div.group');
  const sized = {}, send = later(() => host.change(system, { ...sized }), 350);   // one change when the slider rests
  const flip = (key, label, note) => line(label, note, toggle(host.get(system)[key], v => host.change(system, { [key]: v }), label));
  const shared = h('div.more'), folder = () => { const on = host.get(system)?.folder && host.folder; fill(shared, flip('folder', 'Share a folder', on ? `“${on.name}”, in your home folder on this computer.${o.own ? ' macOS shows it in Finder from its next start.' : ''}` : 'One folder that both can open.'), on && !o.own && line(h('span.pick', on.address), 'Open this address in the browser of the system inside.')); };
  const quit = host.changed.on(() => shared.isConnected ? folder() : quit?.()); folder();
  const still = () => offForMoments(o, c) && m.state !== 'ready';
  const draw = () => fill(moments, line('Saved moments', still() ? 'Turn it off first: here it can’t be saved while it is on.' : 'Save how everything is now, and go back to it any time.', still() ? null : button('Save now', async () => { const name = await ask({ icon: 'files', title: 'Name this moment', field: 'Before the update', yes: 'Save' }); if (name) { host.keep(system, name); draw(); } })),
    m.moments.map((x, i) => line(x.name, day(x.at), button('Go back', async () => { if (await ask({ icon: 'files', title: `Go back to “${x.name}”?`, text: 'What changed in this system since then is lost.', yes: 'Go back', risk: true })) { host.goBack(system, i); app.close(); } }))));
  draw();
  const name = fullName(o, m.version);
  app.open(name, h('div.split', h('div.left', mini(system), o.why && h('p', o.why), h('div.row', button(`Delete ${o.name}`, async () => { if (await ask({ icon: 'files', title: `Delete ${name}?`, text: 'Everything inside it is deleted too. Your own computer stays as it is.', yes: 'Delete', risk: true })) { host.remove(system); app.close(); } }, 'risk'))),
    h('div.stack', h('div.group', sizes(o, c, { ...m }, more => { Object.assign(sized, more); send(); }), m.state !== 'ready' && h('p.why', 'A new size counts from its next start.')),
      h('div.group', o.name !== 'macOS' && flip('clip', 'Copy and paste between them'), shared, flip('sound', 'Sound')), moments)));
}
