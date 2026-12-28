// Viewer: films, sound, PDFs, and a way out for files that no app here can read.
import { h, fill } from '../core/dom.js';
import { files } from '../core/files.js';
import { home } from '../core/home.js';
import { system } from '../core/system.js';
import { saveOut } from '../core/bring.js';
import { fileIcon } from '../shell/find.js';
import { button } from '../ui/parts.js';
import { sizeText } from '../ui/fileview.js';
import { defineApp, wm } from '../shell/wm.js';

/** What is in a file, as something to look at or listen to. */
export function show(n) {
  const src = system.kept(n.data), type = n.type || '', plain = why => h('div.view-plain', h('span.ic', fileIcon(n)), h('b', n.name), h('span', why), button('Save it to this device', () => saveOut(n), 'main'));
  if (!src) return plain(home?.home.state.over.includes(n.data.slice(5)) ? 'It’s too big for the room online, so it’s only on the device it came from.' : 'It is still on its way from your other device.');
  if (type.startsWith('video/')) return h('video', { src, controls: true, playsInline: true });
  if (type.startsWith('audio/')) return h('div.view-plain', h('span.ic', fileIcon(n)), h('b', n.name), h('audio', { src, controls: true }));
  // A phone shows only the first page inside another page, and all of them in a tab of their own.
  if (type === 'application/pdf' && matchMedia('(pointer: coarse)').matches) return h('div.view-plain', h('span.ic', fileIcon(n)), h('b', n.name), h('span', sizeText(n.size || 0)), h('a.btn.main', { href: src, target: '_blank' }, 'Open it'), button('Save it to this device', () => saveOut(n)));
  if (type === 'application/pdf' && navigator.pdfViewerEnabled) return h('iframe', { src, title: n.name });
  return plain(`${sizeText(n.size || 0)}. No app here opens this kind yet.`);
}
function open(win, arg = {}) {
  const body = h('div.view'); let was;
  const draw = () => { const n = files.get(arg.file); if (!n) return win.close(true); const key = n.name + n.data + !!system.kept(n.data); if (key === was) return; was = key; fill(body, show(n)); win.set({ title: n.name }); };
  win.set({ title: '', right: [], body }); Object.assign(win, { save: () => arg, onclose: files.onChange(draw) }); draw();
}
defineApp({ id: 'viewer', name: 'Viewer', source: 'viewer.js', hidden: true, size: [760, 540], min: [320, 240], about: 'Films, sound and PDFs.', open,
  menus: win => ({ File: [{ t: 'Save it to this device', off: !win, run: () => saveOut(files.get(win.save().file)) }] }) });
void wm;
