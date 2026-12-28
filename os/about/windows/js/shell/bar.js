// This style has no bar at the top. The shared desktop starts it here all the same, so
// this is where the windows' frames, the commands and our own art are brought in.
import { h, $ } from '../core/dom.js';
import { allApps, getApp } from './wm.js';
import './frame.js';
import '../art/bare-icons.js';
import '../art/kites.js';
import '../apps/terminal-words.js';
import '../apps/programs-app.js';
export { EDIT, commands, GLOBAL } from './commands.js';

/** What people who come from a PC call things. Search knows these words too. */
const ALSO = { files: 'explorer my computer', write: 'notepad wordpad', notes: 'sticky notes', activity: 'task manager', settings: 'control panel', terminal: 'command prompt cmd', draw: 'paint', pictures: 'photos', web: 'internet' };
export function startBar() {
  getApp('apps').hidden = true;                       // Start shows every app
  for (const a of allApps()) if (ALSO[a.id]) a.words = `${a.words || ''} ${ALSO[a.id]}`;
}
