// A running system: its screen, and a few tools on top of it.
import { h, fill } from '../../any-os/js/core/dom.js';
import { tool, tools } from '../../any-os/js/ui/parts.js';
import { openMenu } from '../../any-os/js/ui/menu.js';
import { offer, fullName, offForMoments, TINY } from '../core.js';
import { detailsSheet } from './details.js';

export const runTitle = (host, system) => fullName(offer(host.computer.kind, system), host.get(system)?.version);

const pause = (host, system) => tool('moon', host.get(system)?.state === 'paused' ? 'Go on' : 'Pause', () => host.get(system).state === 'paused' ? host.start(system) : host.pause(system));

/** screen is the element that shows the system. full() makes it fill everything. */
export function runTools(app, system, { full }) {
  const { host } = app, m = host.get(system);
  if (m?.version === TINY) return tools(pause(host, system), tool('corners', 'Full screen', full), tool('more', 'More', () => { detailsSheet(app, system); app.front?.(); }));
  const more = e => openMenu([
    ...offForMoments(offer(host.computer.kind, system), host.computer) ? [] : [{ t: 'Save this moment', run: () => host.keep(system, 'Saved from the window') }],
    { t: 'Its settings', run() { detailsSheet(app, system); app.front?.(); } }, '-',
    { t: 'Restart', run() { host.off(system); host.start(system); } },
    { t: 'Turn off', run: () => host.off(system) },
  ], { anchor: e.currentTarget });
  return tools(pause(host, system), tool('corners', 'Full screen', full), tool('more', 'More', more));
}
