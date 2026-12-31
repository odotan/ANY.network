// Draw: a sheet of paper and some pens.
import { h, fill } from '../core/dom.js';
import { files } from '../core/files.js';
import { tool, tools, slider } from '../ui/parts.js';
import { ask } from '../ui/dialog.js';
import { defineApp, wm } from '../shell/wm.js';
import { shell } from '../shell/shell.js';
import { home, newId } from '../core/home.js';
const INKS = ['#1c2532', '#e2574c', '#f0a02c', '#3f9a56', '#2f6fe4', '#8653c9', '#ffffff'], W = 1600, H = 1000;
function open(win, arg) {
  let ink = INKS[0], width = 8, past = [], future = [], used = false;
  const c = h('canvas.paper', { width: W, height: H, 'aria-label': 'Drawing' }), g = c.getContext?.('2d'); if (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; }
  const sheets = home?.home.sheets, sheet = arg?.sheet || newId(), held = sheets?.get(sheet); if (held) { g.drawImage(held.c, 0, 0); used = held.used; }
  const hold = () => { if (!sheets) return; const s = sheets.get(sheet) || { c: Object.assign(parent.document.createElement('canvas'), { width: W, height: H }) }; s.used = used; s.c.getContext('2d').drawImage(c, 0, 0); sheets.set(sheet, s); };
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  c.addEventListener('pointerdown', e => {
    if (e.button) return; past.push(g.getImageData(0, 0, W, H)); if (past.length > 14) past.shift(); future = []; used = true; c.setPointerCapture?.(e.pointerId);
    let [x, y] = at(e), mx = x, my = y; const dab = (nx, ny, p) => { g.strokeStyle = ink; g.lineWidth = width * (p && p !== .5 ? .4 + p * 1.2 : 1) * (ink === '#ffffff' ? 3 : 1); g.beginPath(); g.moveTo(mx, my); const qx = (x + nx) / 2, qy = (y + ny) / 2; g.quadraticCurveTo(x, y, qx, qy); g.stroke(); mx = qx; my = qy; x = nx; y = ny; };
    dab(x + .1, y, e.pressure); const move = v => { for (const p of v.getCoalescedEvents?.().length ? v.getCoalescedEvents() : [v]) dab(...at(p), v.pressure); }, up = () => { c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); hold(); };
    c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  });
  const swap = (a, b) => () => { const s = a().pop(); if (!s) return; b().push(g.getImageData(0, 0, W, H)); g.putImageData(s, 0, 0); hold(); };
  const undo = swap(() => past, () => future), redo = swap(() => future, () => past), clear = () => { past.push(g.getImageData(0, 0, W, H)); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); hold(); };
  async function save() { const name = await ask({ icon: 'draw', title: 'Save this drawing', yes: 'Save', field: 'Drawing.jpg' }); if (!name) return false; const small = h('canvas', { width: 1200, height: 750 }); small.getContext('2d').drawImage(c, 0, 0, 1200, 750); const n = files.add('pictures', { name: /\.\w+$/.test(name) ? name : name + '.jpg', kind: 'image', data: small.toDataURL('image/jpeg', .85) }); used = false; hold(); shell.note('Saved in Pictures', n.name, 'draw', { acts: [['Open', () => shell.openFile(n.id)]] }); return true; }
  const inks = h('div.tools.glass-s'); const drawInks = () => fill(inks, INKS.map(k => h('button.ink', { type: 'button', 'aria-label': k === '#ffffff' ? 'Eraser' : 'Pen', title: k === '#ffffff' ? 'Eraser' : 'Pen', class: k === ink ? 'on' : '', style: { background: k }, onclick: () => { ink = k; drawInks(); } }))); drawInks();
  win.set({ title: 'Drawing', left: [], right: [inks, h('span.hide-slim', { style: { width: '110px' } }, slider({ min: 2, max: 46, value: width, label: 'Pen width', onslide: v => { width = v; } })), tools(tool('undo', 'Undo', undo, { keys: '⌘Z' }), tool('get', 'Save to Pictures', save, { keys: '⌘S' }))], body: h('div.desk-paper', c) });
  Object.assign(win, { save: () => ({ sheet }), onclose: () => sheets?.delete(sheet), art: { undo, redo, clear, save }, canClose: async () => { if (!used) return true; const a = await ask({ icon: 'draw', title: 'Keep this drawing?', yes: 'Save…', more: 'Don’t save' }); return a === 'more' || (a === 'yes' && await save()); } });
}
defineApp({ id: 'draw', name: 'Draw', source: 'draw.js', size: [780, 560], min: [420, 320], about: 'Paper and pens. It feels how hard you press, with a pen that can.', words: 'paint sketch picture', open,
  menus: win => { const a = win?.art, off = !a; return { File: [{ t: 'New drawing', k: '⌘N', run: () => wm.open('draw') }, { t: 'Save to Pictures…', k: '⌘S', off, run: () => a.save() }], Edit: [{ t: 'Undo', k: '⌘Z', off, run: () => a.undo() }, { t: 'Redo', k: '⇧⌘Z', off, run: () => a.redo() }, { t: 'Clear the sheet', off, run: () => a.clear() }] }; } });
