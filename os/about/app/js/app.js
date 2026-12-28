// The app: a bar on top, one of three pages under it, and sheets that slide over.
import { h, fill, $ } from '../any-os/js/core/dom.js';
import { seg } from '../any-os/js/ui/parts.js';
import { glyph } from '../any-os/js/art/glyphs.js';
import { appIcon } from '../any-os/js/art/app-icons.js';
import { tell } from '../any-os/js/ui/dialog.js';
import { NAME } from './core.js';
import { systemsPage } from './screens/systems.js';
import { speedPage } from './screens/speed.js';
import { settingsPage } from './screens/settings.js';

const PAGES = { systems: ['Systems', systemsPage], speed: ['Speed', speedPage], settings: ['Settings', settingsPage] };

export function makeApp(host) {
  let page = 'systems';
  const body = h('main.a-body'), sheet = h('div.a-sheet', { hidden: true });
  const chip = h('div.a-this');
  const tabs = seg(Object.entries(PAGES).map(([id, p]) => [id, p[0]]), page, id => app.go(id), 'Page');
  const el = h('section.app', h('header.a-top', h('div.a-name', h('span.a-sign', appIcon('welcome')), h('b', NAME)), tabs, chip), body, sheet);

  const app = {
    el, host,
    go(id) { page = id; tabs.set(id); app.close(); draw(); body.scrollTop = 0; },
    /** Slides a sheet over the page: open(title, element). */
    open(title, inner) {
      fill(sheet, h('div.sh-top', h('button.tool', { type: 'button', 'aria-label': 'Close', title: 'Close', onclick: app.close }, glyph('back')), h('h2', title)), h('div.sh-in', inner));
      sheet.hidden = false; body.inert = true; sheet.querySelector('.tool').focus({ preventScroll: true });
    },
    close() { sheet.hidden = true; body.inert = false; },
  };
  const draw = app.draw = () => {
    const c = host.computer;
    fill(chip, glyph('computer'), h('span', h('b', c.model), h('small', `${c.chip}, ${c.memory} GB`)));
    PAGES[page][1](app, body);
  };
  host.changed.on(draw);
  host.failed?.on((system, why) => tell('That did not work', why[0].toUpperCase() + why.slice(1) + (/[.!?]$/.test(why) ? '' : '.')));
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { app.close(); e.stopPropagation(); } });
  draw();
  return app;
}
