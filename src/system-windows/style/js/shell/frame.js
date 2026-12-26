// What every window wears here: a title bar with an icon and a name, three buttons at the
// right, and the app's menus in the row below. Apps fill their windows as they always do.
import { h, fill, animate, onContext } from '../core/dom.js';
import { style } from '../core/style.js';
import { settings } from '../core/settings.js';
import { closeMenus, openMenu, menuOpen } from '../ui/menu.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { menusOf, windowMenu } from './commands.js';
import { layoutPick, toggleMax } from './snap.js';

// row: menu names in a row. more: one button, for apps whose tools need the room. none: tools only.
const MENUS = { web: 'more', files: 'none', calculator: 'more', settings: 'none', welcome: 'none', activity: 'none', terminal: 'more' };

function menuRow(win) {
  const kind = MENUS[win.app.id] || 'row'; if (kind === 'none') return null;
  let at = -1, names = [];
  const openAt = i => {
    const list = menusOf(win.app, win); closeMenus(); at = i; names[i].classList.add('at');
    openMenu(list[i][1], { anchor: names[i], onclose() { names.forEach(n => n.classList.remove('at')); at = -1; }, side: d => openAt((i + d + list.length) % list.length) });
  };
  const press = i => e => { e.preventDefault(); if (e.pointerType === 'touch') e.target.releasePointerCapture?.(e.pointerId); win.focus(); const was = at === i; closeMenus(); if (!was) openAt(i); };
  const more = h('button.tool.bar-title.more', { type: 'button', title: 'Menu', 'aria-label': 'Menu', 'aria-haspopup': 'menu', onpointerdown(e) { e.preventDefault(); win.focus(); const was = more.classList.contains('at'); closeMenus(); if (was) return; more.classList.add('at'); openMenu(menusOf(win.app, win).map(([t, sub]) => ({ t, sub })), { anchor: more, onclose: () => more.classList.remove('at') }); } }, glyph('menu'));
  names = menusOf(win.app, win).map(([name], i) => h('button.bar-title', { type: 'button', tabIndex: -1, 'aria-haspopup': 'menu', onpointerdown: press(i), onpointerenter: () => { if (at >= 0 && at !== i && menuOpen()) openAt(i); } }, name));
  return h('div.win-menus.no-drag', { class: kind, role: 'menubar', onmousedown: e => e.preventDefault() }, kind === 'row' && names, more);
}

style.dress = (win, { grab }) => {
  const base = Object.getPrototypeOf(win);
  const light = (kind, tip, name, fn) => h('button.light.' + kind, { type: 'button', title: tip, 'aria-label': tip, tabIndex: -1, onclick: fn }, glyph(name));
  let wait; const max = light('max', 'Maximize', 'maxi', () => { clearTimeout(wait); closeMenus(); toggleMax(win); });
  max.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') wait = setTimeout(() => win.tileMenu(), 480); });
  max.addEventListener('pointerleave', () => clearTimeout(wait));
  fill(win.lights, light('mini', 'Minimize', 'min', () => win.minimize()), max, light('shut', 'Close', 'x', () => win.close()));

  const name = h('b', win.title), icon = h('span.cap-ic', { ondblclick: e => { e.stopPropagation(); win.close(); }, onclick: () => win.sysMenu() }, appIcon(win.app.id));
  const cap = win.cap = h('div.win-cap', icon, name, h('i.cap-dot', { title: 'Not saved yet' }));
  cap.addEventListener('pointerdown', e => { if (!e.target.closest('.cap-ic')) grab(e); });
  cap.addEventListener('dblclick', () => win.titleTap());
  onContext(cap, e => openMenu(windowMenu(win), { x: e.clientX, y: e.clientY }));
  win.frame.prepend(cap);

  const menus = menuRow(win);
  Object.assign(win, {
    sysMenu: () => openMenu(windowMenu(win), { anchor: icon }),
    tileMenu: () => layoutPick(win, max),
    titleTap: () => settings.get('titleTap') === 'min' ? win.minimize() : toggleMax(win),
    dirty(on) { win.isDirty = on; cap.classList.toggle('dirty', !!on); },
    set(p) {
      base.set.call(win, p); name.textContent = win.title || win.app.name;
      if (menus && win.barEl.firstChild !== menus) win.barEl.prepend(menus);
      const tools = [...win.barEl.children].some(c => c !== win.titleEl && !c.matches('.gap, .win-menus'));
      win.el.classList.toggle('no-tools', !tools && !menus);
    },
  });
  win.el.classList.add('app-' + win.app.id);
};
/** Minimizing: the window sinks into its place on the taskbar. */
style.pour = (from, to) => {
  to ||= { left: innerWidth / 2, top: innerHeight - 40, width: 40, height: 40 };
  const x = to.left + to.width / 2 - (from.left + from.width / 2), y = to.top + to.height / 2 - (from.top + from.height / 2);
  return [{ transform: 'none', opacity: 1, offset: 0 }, { transform: `translate(${x}px,${y}px) scale(${Math.max(.06, to.width / from.width)})`, opacity: 0, offset: 1 }];
};
