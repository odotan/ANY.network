// The shared desktop, with Properties the way a PC shows them.
export * from './desktop.base.js';
import './desktop.base.js';
import { h } from '../core/dom.js';
import { files } from '../core/files.js';
import { ask } from '../ui/dialog.js';
import { kindName, when } from '../ui/fileview.js';
import { fileIcon } from './find.js';
import { shell } from './shell.js';

shell.info = id => {
  const n = files.get(id), inside = files.in(id).length, row = (a, b) => h('p.info-row', h('span', a), h('span.can-select', b));
  ask({ icon: 'files', title: `${n.name} properties`, no: null, yes: 'OK', sound: false, body: h('div.info', h('span.fic', fileIcon(n)),
    row('Type', `${kindName(n)}${n.kind === 'text' ? ` (${/\.\w+$/.exec(n.name)?.[0] || 'no ending'})` : ''}`), row('Where', n.parent ? files.path(n.parent) : 'This computer'), row('Size', `${files.size(id).toLocaleString('en')} bytes`),
    n.kind === 'folder' && row('Inside', `${inside} ${inside === 1 ? 'item' : 'items'}`), row('Made', when(n.made)), row('Changed', when(n.changed)), n.tags.length > 0 && row('Tags', n.tags.join(', '))) });
};
