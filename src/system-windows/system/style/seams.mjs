// The pages of the real system, made from ANY OS's own (../../../system-mac/system/shell/web), with the few places
// where this style differs. Same rule as ../../seams.mjs: a text that no longer fits stops the build.
export const REAL = {
  'system.js': [['export const isMac = true;       // ⌘ is the key beside the space bar, on every computer', 'export const isMac = false;']],
  'files.js': [
    ["'/js/core/files.js?web'", "'/js/core/files.base.js?web'"],
    ["'ours:", "'any-start:", 5],
    ["done('Move to trash'", "done('Delete'"],
    // The words of this style for the two places that every computer has
    ["for (const n of ask('list')) {", "for (const n of ask('list')) {\n    n.name = { root: 'This PC', trash: 'Bin' }[n.id] || n.name;"],
  ],
  // The Wi-Fi list opens over the taskbar, not under a menu bar
  'networks.js': [['], { anchor });', '], { anchor, up: true });']],
  'look.js': [["'ours:settings'", "'any-start:settings'"]],
  'wm.js': [["own.win.el.classList.toggle('active', !!list.find(w => w.page === number)?.d.active);", "{ const me = list.find(w => w.page === number)?.d; own.win.el.classList.toggle('active', !!me?.active); own.win.zone = me?.max ? 'fill' : null; own.win.el.dataset.zone = own.win.zone || ''; }"]],
  'forward.js': [
    ["import { files } from './files.js';", "import { files } from './files.js';\nimport { isProgram, openProgram } from './programs.js';"],
    ['const n = files.get(id); if (', "const n = files.get(id); if (!app && isProgram(n) && !files.isIn(id, 'trash')) openProgram(n); else if ("],
    ["'lock', 'sleep']", "'lock', 'sleep', 'power', 'off', 'restart']"],
    ['shell.switcher = () => {};', "shell.switcher = d => host.kwin(d > 0 ? 'Walk Through Windows' : 'Walk Through Windows (Reverse)');"],
  ],
  'part-app.js': [
    ["import { menus } from '/js/shell/bar.js';", "import { startBar } from '/js/shell/bar.js';\nstartBar();"],
    // The menus are in the window itself, so nobody else needs them
    ['now = menus().filter(', 'now = [].filter('],
    // The title bar is glass too
    ['host.glass(win.el.classList', 'const cap = win.cap?.offsetHeight || 0, max = !!win.zone; host.glass(win.el.classList'],
    ['s ? [[0, 0, s, H, r], [r, 0, s - r, H, 0]] : []);', '[cap && [0, 0, W, cap, max ? 0 : r], cap && [0, r, W, cap - r, 0], s && [0, cap, s, H - cap, 0]].filter(Boolean));'],
  ],
};
