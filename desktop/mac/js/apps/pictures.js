// Pictures: look through the pictures in a folder.
import { h, fill, clamp, drag } from '../core/dom.js';
import { files } from '../core/files.js';
import { settings } from '../core/settings.js';
import { pictureSrc } from '../art/wallpapers.js';
import { tool, tools, empty } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
import { shell } from '../shell/shell.js';
function open(win, arg = {}) {
  let id = arg.file || null, zoom = 1, turn = 0, x = 0, y = 0;
  const body = h('div', { style: { flex: 1, display: 'flex', 'min-height': 0 } });
  const all = () => files.all().filter(n => n.kind === 'image'), near = () => { const n = files.get(id); return n ? files.in(n.parent).filter(k => k.kind === 'image').sort((a, b) => a.name.localeCompare(b.name)) : []; };
  const step = d => { const l = near(), i = l.findIndex(n => n.id === id) + d; if (l[i]) show(l[i].id); };
  const img = h('img', { alt: '', draggable: false }), stage = h('div.pic-stage', img), put = () => { img.style.transform = `translate(${x}px,${y}px) scale(${zoom}) rotate(${turn}deg)`; };
  const scale = k => { zoom = clamp(k ? zoom * k : 1, .2, 12); if (zoom <= 1) x = y = 0; put(); };
  stage.addEventListener('wheel', e => { e.preventDefault(); scale(Math.exp(-e.deltaY / 320)); }, { passive: false });
  stage.addEventListener('pointerdown', e => { const a = x, b = y; if (zoom > 1) drag(e, { move: (v, dx, dy) => { x = a + dx; y = b + dy; put(); } }); }); stage.addEventListener('dblclick', () => scale(zoom > 1 ? 0 : 2.5));
  const one = tools(tool('back', 'Previous', () => step(-1)), tool('fwd', 'Next', () => step(1))), act = tools(tool('zoomout', 'Smaller', () => scale(.8), { keys: '⌘-' }), tool('zoomin', 'Larger', () => scale(1.25), { keys: '⌘+' }), tool('reload', 'Turn', () => { turn += 90; put(); }, { keys: '⌘R' }), tool('desk', 'Use as wallpaper', () => wall(), {})), home = tools(tool('icons', 'All pictures', () => show(null)));
  function wall() { const n = files.get(id); if (!n) return; settings.set('wallpaper', /^art:(\w+)/.exec(n.data)?.[1] || 'file:' + id); shell.note('New wallpaper', n.name, 'pictures', { brief: true }); }
  function show(to) {
    id = files.get(to)?.kind === 'image' ? to : null; zoom = 1; turn = x = y = 0; one.hidden = act.hidden = home.hidden = !id;
    if (id) { const n = files.get(id); img.src = pictureSrc(n.data); put(); fill(body, stage); win.set({ title: n.name }); }
    else { const l = all(); fill(body, l.length ? h('div.pic-grid', l.map(n => h('button', { type: 'button', title: n.name, onclick: () => show(n.id) }, h('img', { src: pictureSrc(n.data), alt: n.name })))) : empty('No pictures yet', 'Drop some from your computer onto this window.')); win.set({ title: 'Pictures' }); }
  }
  body.dataset.drop = ''; body._folder = () => 'pictures';
  win.set({ left: home, right: [act, one], body }); Object.assign(win, { pic: { step, scale, wall, all: () => show(null), turn: () => { turn += 90; put(); }, on: () => !!id }, save: () => ({ file: id }), keys: e => { if (!id || e.metaKey) return false; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') show(null); else return false; return true; } });
  win.onclose = files.onChange(() => { if (!id || !files.get(id)) show(null); }); show(id);
}
defineApp({ id: 'pictures', name: 'Pictures', source: 'pictures.js', size: [760, 540], min: [380, 280], about: 'Your pictures, large.', words: 'photos images viewer preview', open,
  menus: win => { const p = win?.pic, off = !p?.on(); return { File: [{ t: 'New window', k: '⌘N', run: () => wm.open('pictures') }, { t: 'All pictures', k: '⌘L', off, run: () => p.all() }, { t: 'Use as wallpaper', off, run: () => p.wall() }], View: [{ t: 'Larger', k: '⌘+', off, run: () => p.scale(1.25) }, { t: 'Smaller', k: '⌘-', off, run: () => p.scale(.8) }, { t: 'Fit', k: '⌘0', off, run: () => p.scale(0) }, { t: 'Turn', k: '⌘R', off, run: () => p.turn() }] }; } });
