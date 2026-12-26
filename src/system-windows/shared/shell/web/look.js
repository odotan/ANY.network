// What every page does first: colors, light and dark, text size, and staying in
// step when another page changes a setting.
import { settings, ACCENTS, SCHEMA } from '/js/core/settings.js';
import { shell } from '/js/shell/shell.js';
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
const setMode = () => { const m = settings.get('mode'); root.dataset.mode = m !== 'auto' ? m : night.matches ? 'dark' : 'light'; shell.paintWall?.(); };
settings.on('mode', setMode, true); night.addEventListener('change', setMode);
settings.on('accent', v => root.style.setProperty('--accent', ACCENTS[v]), true);
settings.on('text', v => root.style.setProperty('--s', v / 100), true);
settings.on('borders', v => root.toggleAttribute('data-borders', v), true);
settings.on('round', v => root.style.setProperty('--r-win', `${v}px`), true);
addEventListener('storage', e => { if (e.key !== 'ours:settings') return; let s = {}; try { s = JSON.parse(e.newValue) || {}; } catch { /* as it was */ } for (const d of SCHEMA) settings.set(d.id, s[d.id] ?? d.def); });
