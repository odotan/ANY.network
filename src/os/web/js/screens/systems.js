// The first page: three systems, each on its card with one button.
import { h, fill } from '../../any-os/js/core/dom.js';
import { button, tool } from '../../any-os/js/ui/parts.js';
import { catalog, offer, fullName, level, workLevel, own, room, least, firstVersion, TINY } from '../core.js';
import { ask } from '../../any-os/js/ui/dialog.js';
import { mini } from '../mini.js';
import { setUpSheet } from './setup.js';
import { detailsSheet } from './details.js';

const SAYS = { on: 'On', paused: 'Paused', ready: 'Off', failed: 'Not set up' };

export function start(app, m) {
  const c = app.host.computer, left = room(c) - app.host.inUse;
  if (m.state !== 'paused' && m.memory > left) return app.open('Too little memory left', h('div.stack', h('p', `This system uses ${m.memory} GB, and ${Math.max(0, left)} GB is free now. Turn another one off first, or give this one less.`), h('div.row', button('Give it less', () => detailsSheet(app, m.system), 'main'))));
  app.host.start(m.system);
  if (!app.host.demo && !offer(c.kind, m.system).own) app.host.show(m.system);   // its window, which waits until it is on
}

function card(app, s) {
  const { host } = app, m = host.get(s.id), o = offer(host.computer.kind, s.id), making = m?.state === 'making', tiny = m?.version === TINY, work = tiny ? 1 : workLevel(o, host.computer), fits = m || firstVersion(o, host.computer);
  const act = m?.state === 'failed' ? button('OK', () => host.cancel(s.id), 'main') : !fits ? h('p.no', !o.versions.length ? 'Comes in a later version' : `Needs a computer with ${Math.min(...o.versions.map(v => least(o, v[0]))) + 4} GB of memory`) : !m ? button('Set up', () => setUpSheet(app, s.id), 'main') : making ? button('Cancel', () => host.cancel(s.id)) :
    m.state === 'on' ? button('Show', () => host.show(s.id), 'main') : button(m.state === 'paused' ? 'Go on' : 'Open', () => start(app, m), 'main');
  return h('article.card', { class: m ? m.state : 'none' },
    h('div.c-pic', mini(s.id), m && !making && h('span.state', h('i'), m.step || SAYS[m.state]), making && h('div.c-make', h('b', `${Math.round(m.done)}%`), h('div.bar', h('i', { style: { width: m.done + '%' } })), h('span', m.step))),
    h('div.c-text', h('h2', s.name), h('p', m?.error ? m.error : m ? fullName(o, m.version) : o.short), h('p.speed', h('i.lv', { data: { n: work } }), tiny ? 'Real, and runs in this page' : level('work', work))),
    h('div.c-act', act, m && !making && m.state !== 'failed' && tool('more', `More about ${s.name}`, () => detailsSheet(app, s.id))));
}

function memory(host) {
  const c = host.computer, on = host.all.filter(m => m.state === 'on' && m.memory), kept = own(c), free = Math.max(0, room(c) - host.inUse), part = (cls, n, t) => h('span', { class: cls, style: { flex: n } }, h('b', t), h('small', `${n} GB`));
  return h('div.mem', { 'aria-label': 'Memory' }, part('own', kept, 'This computer keeps'), on.map(m => part(m.system, m.memory, catalog.systems.find(s => s.id === m.system).name)), part('free', free, 'Free'));
}

/** What stands on top until systems run at full speed: title, note, button, step. The engine
    (internal/speed) says where it stands; on a careful computer it is tried for one start first. */
const SPEED = {
  off: ['Everything runs slowly right now', 'Windows has to let this app reach the chip. It asks you once, and then needs a restart.', 'Turn on full speed', 'on'],
  restart: ['Full speed needs a restart', 'Save your work first. Then open this app again.', 'Restart now', 'restart'],
  ready: ['Full speed can be tried now', 'It is turned on for the next start of Windows only.', 'Try it', 'try'],
  works: ['Full speed works on this computer', 'It was on for this start only. Keep it on for every start?', 'Keep it on', 'keep'],
  back: ['Full speed does not work on this computer', 'Windows went back to normal by itself. Everything still runs, slowly.', 'OK', 'undo'],
};
const CARE = { icon: 'settings', title: 'It is tried once first', yes: 'Go on', no: 'Not now',
  text: 'One owner of a laptop like this wrote in 2022 that Windows did not start again after this. So the app turns it on for one start only. If the screen stays dark, hold the power button until the computer is off, and start it again. Everything is then as it was.' };

function speedLine(host) {
  const c = host.computer, at = c.os === 'windows' ? SPEED[c.speed || (c.accel === 'tcg' ? 'off' : '')] : c.accel === 'tcg' && [SPEED.off[0], 'This app can’t reach the chip’s own way of running other systems.'];
  if (!at) return null;
  const [title, note, label, step] = at;
  const go = async () => { if (step !== 'on' || !c.careful) host.speedUp(step); else if (await ask(CARE)) host.speedUp('prepare'); };
  return h('div.slow', { class: c.speed === 'works' ? 'good' : '' }, h('div', h('b', title), h('small', note)), label && button(label, go, 'main'));
}

export function systemsPage(app, el) {
  const why = catalog.systems.map(s => [s, offer(app.host.computer.kind, s.id)]).find(([s, o]) => s.id === 'mac' && o.guest !== 'macos-apple')?.[1].why;
  fill(el, speedLine(app.host), h('div.cards', catalog.systems.map(s => card(app, s))), memory(app.host), why && h('p.why', why));
}
