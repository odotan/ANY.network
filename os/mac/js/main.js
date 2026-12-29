// Starts the desktop: look first, then the parts, then the windows from last time.
import { $, animate } from './core/dom.js';
import { settings, ACCENTS } from './core/settings.js';
import { files } from './core/files.js';
import { system } from './core/system.js';
import { wm } from './shell/wm.js';
import './apps/index.js';
import './shell/overview.js';
import { startBar } from './shell/bar.js';
import { startDock } from './shell/dock.js';
import { startDesktop } from './shell/desktop.js';
import { deskWidgets } from './shell/panels.js';
import { shell } from './shell/shell.js';
import { home } from './core/home.js';
import { startPhone } from './shell/phone.js';

const root = document.documentElement;
const night = matchMedia('(prefers-color-scheme: dark)');
function setMode() {
  const m = settings.get('mode'), asked = root.dataset.theme;
  root.dataset.mode = m !== 'auto' ? m : asked === 'dark' || asked === 'light' ? asked : night.matches ? 'dark' : 'light';
  shell.paintWall?.();
}
settings.on('mode', setMode, true); night.addEventListener?.('change', setMode);
new MutationObserver(setMode).observe(root, { attributeFilter: ['data-theme'] });
settings.on('accent', v => root.style.setProperty('--accent', ACCENTS[v]), true);
settings.on('round', v => root.style.setProperty('--r-win', `${v}px`), true);
settings.on('text', v => root.style.setProperty('--s', v / 100), true);
settings.on('borders', v => root.toggleAttribute('data-borders', v), true);
settings.on('brightness', v => { $('#dim').style.opacity = (100 - v) / 100; }, true);

startDesktop(); wm.start(); startBar(); startDock(); deskWidgets();
if (!wm.restore() && !system.load('met') && innerWidth >= 700) { wm.open('welcome'); system.save('met', true); }
startPhone();
const saveAll = () => { wm.saveNow(); files.saveNow(); };
home?.ready(saveAll, () => wm.wins.some(w => w.isDirty));
addEventListener('pagehide', saveAll); document.addEventListener('visibilitychange', () => document.hidden && saveAll());
window.claude?.hot?.snapshot?.(() => { saveAll(); return { ok: 1 }; });
animate($('#dock'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
