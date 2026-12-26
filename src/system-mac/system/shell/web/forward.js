// Find, controls, notices and the rest live on the shell's page. Other pages ask it.
import { say } from './link.js';
import { files } from './files.js';
export function forward(shell) {
  for (const k of ['find', 'apps', 'controls', 'notices', 'hints', 'lock', 'sleep']) shell[k] = (...args) => say({ to: 'shell', call: k, args: args.filter(a => typeof a !== 'object') });
  shell.overview = () => host.kwin('Overview');
  shell.switcher = () => {};
  const web = shell.note; shell.note = (title, text, app, more = {}) => more.acts ? web(title, text, app, more) : say({ to: 'shell', call: 'note', args: [title, text, app, { brief: !!more.brief }] });
  openReal(shell);
}
/** Files our apps don't know go to the Linux app that does. */
export function openReal(shell) { const open = shell.openFile; shell.openFile = (id, app) => { const n = files.get(id); if (n?.kind === 'file' && !files.isIn(id, 'trash')) host.openFile(n.path); else open(id, app); }; }
