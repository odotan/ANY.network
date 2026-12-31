// Everything that differs between this browser preview and the real system
// lives here. On the real system each function talks to Linux instead.
import { emitter } from './dom.js';
import { tie } from './home.js';

// The name lives here and nowhere else (index.html repeats it once, in its title and description).
export const NAME = 'ANY OS';     // part of the ANY family, with ANY always in capitals
export const VERSION = '0.11.0';
export const PREVIEW = true;

const KEY = 'any-start:';   // from the first working name; it stays, so that what people saved still opens
let works = true;

export const system = {
  changed: emitter(),
  battery: null,          // {level, charging} when the browser tells us
  get online() { return navigator.onLine !== false; },

  /** Saved things. In the browser: this browser's own storage. */
  load(name) {
    try { const t = localStorage.getItem(KEY + name); return t ? JSON.parse(t) : null; } catch { return null; }
  },
  save(name, value) {
    try { localStorage.setItem(KEY + name, JSON.stringify(value)); works = true; return true; } catch { works = false; return false; }
  },
  get keeps() { return works; },
  used() {
    try { return Object.keys(localStorage).filter(k => k.startsWith(KEY)).reduce((n, k) => n + localStorage[k].length, 0); } catch { return 0; }
  },
  eraseAll() {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k); } catch { /* nothing kept */ }
  },
  restart() { location.reload(); },
  async copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  },
  async fullScreen(on) {
    try {
      if (on) { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(); }
      else await document.exitFullscreen();
      return true;
    } catch { return !!document.fullscreenElement; }
  },
};

const ua = navigator.userAgentData?.platform || navigator.platform || '';
export const isMac = /mac|iphone|ipad/i.test(ua);

tie(system);
addEventListener('online', () => system.changed.emit());
addEventListener('offline', () => system.changed.emit());
navigator.getBattery?.().then(b => {
  const read = () => { system.battery = { level: b.level, charging: b.charging }; system.changed.emit(); };
  read();
  b.addEventListener('levelchange', read);
  b.addEventListener('chargingchange', read);
}).catch(() => {});
