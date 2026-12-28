// Windows programs: which ones run, which ones partly, and what to use instead.
import { h, fill } from '../core/dom.js';
import { PREVIEW } from '../core/system.js';
import { PROGRAMS, KINDS, CHECKED, CARRIES, lookUp } from '../core/windows-programs.js';
import { glyph } from '../art/glyphs.js';
import { style } from '../core/style.js';
import { seg, search, empty } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
import { home } from '../core/home.js';

const count = k => PROGRAMS.filter(p => p.kind === k).length;
const isProgram = name => /\.(exe|msi)$/i.test(name);

function open(win, arg) {
  let kind = 'all', asked = arg?.name || '';
  const list = h('div.pg-list'), say = h('div.pg-say'), find = search('Find a program', () => draw());
  const kinds = seg([['all', 'All'], ...Object.entries(KINDS).map(([id, k]) => [id, k.name])], kind, v => { kind = v; draw(); }, 'Which');
  const row = p => h('div.pg-row', { 'data-kind': p.kind }, h('i', { style: { background: KINDS[p.kind].tint } }, glyph(KINDS[p.kind].glyph)),
    h('span', h('b', p.name), p.note && h('span.pg-note', p.note), p.use && h('span.pg-note', `Instead: ${p.use}`), h('small', p.from)), h('em', KINDS[p.kind].name));
  function draw() {
    const all = lookUp(find.input.value), hits = kind === 'all' ? all : all.filter(p => p.kind === kind);
    say.hidden = !asked;
    if (asked) fill(say, h('b', asked), h('span', !PREVIEW ? 'It didn’t open. This is what we know about it.' : hits.length ? 'Windows programs open on the real system. This is what we know about this one.' : 'Windows programs open on the real system. This one isn’t on our list yet, so there you would just try it.'));
    fill(list, hits.length ? (find.input.value || kind !== 'all' ? hits.map(row) : Object.keys(KINDS).flatMap(k => [h('h3', KINDS[k].name, h('small', String(count(k)))), ...hits.filter(p => p.kind === k).map(row)])) : empty('Not on our list', 'Most programs that aren’t here have simply not been looked at yet.'));
    list.scrollTop = 0;
  }
  win.ask = name => { asked = name; find.input.value = name.replace(/\.(exe|msi)$/i, ''); draw(); };
  win.set({ title: 'Windows apps', body: h('div.pg', h('div.pg-top', find, kinds), say, list, h('div.pg-foot', `Read on ${CHECKED}. The system carries Wine ${CARRIES}, which opens these programs. On Apple’s M chips fewer of them work.`)) });
  win.save = () => asked ? { name: asked } : null;
  asked ? win.ask(asked) : draw();
}
defineApp({ id: 'programs', hidden: !!home, name: 'Windows apps', source: 'programs-app.js', size: [720, 600], min: [360, 340], single: true, about: 'Which Windows programs work here.', words: 'wine exe compatibility photoshop office games install', open });

/** A program someone double-clicked, or dropped in from the computer. True when it is one. */
style.runs = name => { if (!isProgram(name)) return false; wm.open('programs', { name })?.ask(name); return true; };
