// The app's own settings, few on purpose.
import { h, fill } from '../../any-os/js/core/dom.js';
import { button, toggle } from '../../any-os/js/ui/parts.js';
import { NAME, VERSION } from '../core.js';
import { line } from './setup.js';

const keep = { battery: true, login: false };
export function settingsPage(app, el) {
  const flip = (k, label, note) => line(label, note, toggle(keep[k], v => { keep[k] = v; }, label));
  fill(el, h('div.stack.narrow',
    h('div.group', line('Where the systems are kept', 'Each one is a single file. Move it, copy it, or put it on another disk.', button('Choose a folder', () => {})), flip('battery', 'Pause them when the battery is low'), flip('login', `Open ${NAME} when the computer starts`)),
    h('div.group', line(`${NAME} ${VERSION}`, 'Open source, built on QEMU. On Apple Macs, new macOS runs on Apple’s own part of the system.'))));
}
