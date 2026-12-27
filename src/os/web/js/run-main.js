// The window of one running system: its live screen under the shared tools.
import { h, fill, $ } from '../any-os/js/core/dom.js';
import { button } from '../any-os/js/ui/parts.js';
import RFB from '../vendor/novnc/core/rfb.js';
import { followLook } from './look.js';
import { liveHost } from './live-host.js';
import { runTitle, runTools } from './screens/run.js';

followLook();
const system = location.search.slice(1), host = await liveHost();
const place = h('div'), note = h('div', { id: 'note' }), app = { host, open() { open('/', 'any-main'); } };
fill($('#screen'), place, note);
document.title = runTitle(host, system);
let rfb = null, last = '';

function connect() {
  rfb = new RFB(place, `ws://${location.host}/api/screen/${system}`, { wsProtocols: ['binary'] });
  rfb.scaleViewport = true; rfb.resizeSession = true; rfb.background = 'transparent'; rfb.showDotCursor = true;
  rfb.addEventListener('connect', () => { note.hidden = true; rfb.focus(); });
  rfb.addEventListener('disconnect', () => { rfb = null; place.replaceChildren(); draw(true); });
  rfb.addEventListener('clipboard', e => host.get(system)?.clip && navigator.clipboard?.writeText(e.detail.text).catch(() => {}));
}
addEventListener('focus', async () => { if (rfb && host.get(system)?.clip) { const t = await navigator.clipboard?.readText?.().catch(() => ''); if (t) rfb.clipboardPasteFrom(t); } });

function draw(again) {
  const m = host.get(system), state = m?.state ?? 'none', ending = m?.step ? `, ${m.step.toLowerCase()}` : '';
  if (state + ending === last && again !== true) return;
  last = state + ending;
  fill($('#top'), h('b', runTitle(host, system) + ending), runTools(app, system, { full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() }));
  if (state === 'on' && !rfb) connect();
  note.hidden = state === 'on' && !!rfb;
  if (state === 'paused') { fill(note, 'Paused', button('Go on', () => host.start(system), 'main')); note.hidden = false; }
  if (state === 'ready') fill(note, m.error || 'It is off.', button('Start', () => host.start(system), 'main'));
  if (state === 'none') fill(note, 'This system is not set up.');
}
host.changed.on(draw);
draw();
