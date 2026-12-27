// The app's own settings, few on purpose.
import { h, fill } from '../../any-os/js/core/dom.js';
import { button, toggle } from '../../any-os/js/ui/parts.js';
import { NAME, VERSION } from '../core.js';
import { ask } from '../../any-os/js/ui/dialog.js';
import { line } from './setup.js';

/** Quitting turns every system off first, the way its own button does. */
async function quit(host) {
  const on = host.all.filter(m => m.state === 'on' || m.state === 'paused').length;
  if (on && !await ask({ icon: 'welcome', title: `Quit ${NAME}?`, text: on > 1 ? 'The systems that are on are turned off first.' : 'The system that is on is turned off first.', yes: 'Quit' })) return;
  if (await host.quit()) { fill(document.body, h('p.bye', `${NAME} has quit. You can close this window.`)); window.close(); }
}

export function settingsPage(app, el) {
  const { host } = app, flip = (k, label, note) => line(label, note, toggle(host.habits[k], v => host.habit({ [k]: v }), label));
  fill(el, h('div.stack.narrow',
    h('div.group', line('Where the systems are kept', host.place, button('Show', () => host.showFiles())), flip('battery', 'Pause them when the battery is low'), flip('login', `Open ${NAME} when the computer starts`)),
    h('div.group', line(`${NAME} ${VERSION}`, 'Open source, built on QEMU. On Apple Macs, new macOS runs on Apple’s own part of the system.'),
      !host.demo && line(`Quit ${NAME}`, 'Closing its window leaves your systems running.', button('Quit', () => quit(host))))));
}
