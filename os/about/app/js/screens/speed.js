// What runs how fast, on every kind of computer. All of it comes from the catalog.
import { h, fill } from '../../any-os/js/core/dom.js';
import { catalog, offer, level } from '../core.js';

const meter = (kind, n) => h('div.meter', { data: { n } }, h('span', h('i'), h('i'), h('i')), h('b', level(kind, n)));

export function speedPage(app, el) {
  const now = app.host.computer.kind;
  fill(el, h('div.kinds', Object.entries(catalog.computers).map(([kind, c]) => {
    const rows = [...catalog.systems.map(s => offer(kind, s.id)), catalog.other[kind]];
    return h('section.kind', { class: kind === now ? 'now' : '' }, h('header', h('h2', c.name), h('small', kind === now ? 'This computer' : c.chip)),
      rows.map(r => h('div.sp', h('h3', r.name), h('div.two', h('label', 'Work'), meter('work', r.work), h('label', '3D games'), meter('games', r.games)))), h('p.why', catalog.other[kind].why));
  })));
}
