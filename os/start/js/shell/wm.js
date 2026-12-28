// Windows: opening, moving, resizing, tiling, minimizing, desktops, and which
// app is in front. Apps never touch their window's frame; they fill it with win.set().
import { h, $, drag, clamp, px, animate, emitter, later, fill, calm } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { system } from '../core/system.js';
import { openMenu, closeMenus } from '../ui/menu.js';
import { glass } from '../ui/glass.js';
import { glyph } from '../art/glyphs.js';
import { phoneArea } from './phone-area.js';
import { style } from '../core/style.js';

const REG = new Map();
export const defineApp = app => REG.set(app.id, app);
export const getApp = id => REG.get(id);
export const allApps = () => [...REG.values()].filter(a => !a.hidden);

const wins = [], running = new Set(), hiddenApps = new Set(), closed = [];
let spaces = [], current = 0, z = 10, active = null, frontApp = 'files', nextId = 1, away = false;
const changed = emitter(), bounce = emitter();
const saveSession = later(() => wm.saveNow(), 400);
const touch = () => { changed.emit(); saveSession(); };
export const narrow = () => innerWidth < 700;

/** The part of the screen windows may use. */
export function area() {
  if (narrow()) return phoneArea();
  if (style.area) return style.area();
  const bar = settings.get('barHide') ? 0 : $('#bar')?.offsetHeight || 30, a = { x: 0, y: bar, w: innerWidth, h: innerHeight - bar };
  if (!settings.get('dockHide')) {
    const side = dockSide(), t = Math.round(settings.get('dockSize') + 26);
    if (side === 'bottom') a.h -= t; else { a.w -= t; if (side === 'left') a.x = t; }
  }
  return a;
}
export const dockSide = () => narrow() ? 'bottom' : settings.get('dockSide');

export const ZONES = { left: [0, 0, 1, 2], right: [1, 0, 1, 2], top: [0, 0, 2, 1], bottom: [0, 1, 2, 1], tl: [0, 0, 1, 1], tr: [1, 0, 1, 1], bl: [0, 1, 1, 1], br: [1, 1, 1, 1], fill: [0, 0, 2, 2] };
export const ZONE_NAMES = { fill: 'Fill', left: 'Left half', right: 'Right half', top: 'Top half', bottom: 'Bottom half', tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right' };
export function zoneRect(zone) {
  const a = area(), g = narrow() ? 0 : settings.get('tileGap'), [c, r, cs, rs] = ZONES[zone];
  const cw = (a.w - g * 3) / 2, ch = (a.h - g * 3) / 2;
  return { x: a.x + g + c * (cw + g), y: a.y + g + r * (ch + g), w: cs * cw + (cs - 1) * g, h: rs * ch + (rs - 1) * g };
}

class Win {
  constructor(app, state) {
    this.id = nextId++; this.app = app; this.min = false; this.zone = null; this.title = app.name;
    const [mw, mh] = app.min || [300, 220]; this.minW = mw; this.minH = mh;
    const light = (kind, tip, name, fn) => h('button.light.' + kind, { type: 'button', title: tip, 'aria-label': tip, onclick: fn }, glyph(name));
    this.lights = h('div.lights', light('shut', 'Close', 'x', e => e.altKey ? wm.closeAll(app.id) : this.close()), light('mini', 'Minimize', 'min', () => this.minimize()), light('full', 'Full screen. Hold for more', 'grow', e => e.altKey ? this.zoom() : this.toggleFull()));
    this.lights.lastChild.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') this.tileTimer = setTimeout(() => this.tileMenu(), 650); });
    this.lights.lastChild.addEventListener('pointerleave', () => clearTimeout(this.tileTimer));
    this.lights.lastChild.addEventListener('pointerdown', () => { clearTimeout(this.tileTimer); this.tileTimer = setTimeout(() => this.tileMenu(), 450); });
    this.lights.lastChild.addEventListener('pointerup', () => clearTimeout(this.tileTimer));
    this.sideEl = h('div.win-side'); this.barEl = h('div.win-bar'); this.body = h('div.win-body');
    this.main = h('div.win-main', this.body, this.barEl);
    this.frame = h('div.win-frame', this.sideEl, this.main);
    this.el = h('div.win', { role: 'dialog', 'aria-label': app.name, data: { app: app.id }, onpointerdown: () => this.focus() }, this.frame, this.lights,
      ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => h('div.rz.' + d, { onpointerdown: e => this.resize(e, d) })));
    const grab = e => { if (e.button === 0 && !e.target.closest('button,input,textarea,select,a,[contenteditable=true],.no-drag')) this.move(e); };
    this.barEl.addEventListener('pointerdown', grab);
    this.sideEl.addEventListener('pointerdown', e => { if (e.clientY - this.el.getBoundingClientRect().top < 48) grab(e); });
    const twice = e => { if (!e.target.closest('button,input,.no-drag') && (e.currentTarget === this.barEl || e.clientY - this.el.getBoundingClientRect().top < 48)) this.titleTap(); };
    this.barEl.addEventListener('dblclick', twice); this.sideEl.addEventListener('dblclick', twice);
    // ⌘-drag moves any window from anywhere, without bringing it forward
    this.el.addEventListener('pointerdown', e => { if (e.metaKey && e.ctrlKey && e.button === 0) { e.stopPropagation(); e.preventDefault(); this.move(e); } }, true);
    style.dress?.(this, { grab });
    if (state) this.place(state); else this.placeNew(app.size || [720, 480]);
  }
  /** set({title, side, left, right, body, scroll, see}): an app fills its window with this. */
  set(p) {
    if (p.title != null) { this.title = p.title; this.el.setAttribute('aria-label', `${p.title}, ${this.app.name}`); if (this.titleEl) this.titleEl.firstChild.textContent = p.title; }
    if ('sub' in p && this.titleEl) this.titleEl.lastChild.textContent = p.sub || '';
    if (p.side) fill(this.sideEl, p.side);
    if (p.left || p.right || p.body) {
      this.titleEl ||= h('div.win-title', h('b', this.title), h('small', p.sub || ''));
      if (p.left || p.right || !this.barEl.firstChild) fill(this.barEl, p.left, this.titleEl, h('span.gap'), p.right);
    }
    if (p.body) fill(this.body, p.body);
    this.el.classList.toggle('has-side', !!this.sideEl.firstChild && !this.sideOff);
    if (p.see != null) { this.el.classList.toggle('see', p.see); if (p.see) glass(this.frame, { stretch: true }); }
    if (p.scroll) p.scroll.addEventListener('scroll', () => this.barEl.classList.toggle('under', p.scroll.scrollTop > 4), { passive: true });
    if (p.flat) this.el.classList.add('flat');
    touch();
  }
  toggleSide() { this.sideOff = !this.sideOff; this.el.classList.toggle('has-side', !this.sideOff); }
  dirty(on) { this.isDirty = on; this.lights.firstChild.classList.toggle('dirty', !!on); }

  place(r) { for (const k of ['x', 'y', 'w', 'h']) if (Number.isFinite(r[k])) this[k] = Math.round(r[k]); this.draw(); }
  placeNew([w, hh]) {
    const a = area(), same = wins.filter(v => v.app === this.app && !v.min).length, n = wins.filter(v => !v.min && v.space === spaces[current]).length;
    w = Math.min(w, a.w - 24); hh = Math.min(hh, a.h - 24);
    const off = ((same || n) * 28) % 170;
    this.place({ w, h: hh, x: clamp(a.x + (a.w - w) / 2 - 60 + off, a.x + 8, a.x + a.w - w - 8), y: clamp(a.y + (a.h - hh) / 2.6 - 40 + off, a.y + 8, a.y + a.h - hh - 8) });
  }
  draw() {
    if (this.full) Object.assign(this.el.style, { left: 0, top: 0, width: '100%', height: '100%' });
    else {
      if (narrow() && !this.zone) { const a = area(); Object.assign(this.el.style, { left: px(a.x + 4), top: px(a.y + 2), width: px(a.w - 8), height: px(a.h - 4) }); }
      else Object.assign(this.el.style, { left: px(this.x), top: px(this.y), width: px(this.w), height: px(this.h) });
    }
    this.el.dataset.zone = this.full ? 'full' : this.zone || '';
    this.el.classList.toggle('slim', (narrow() ? innerWidth : this.w) < 560);
    this.onresize?.();
  }
  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  /** Goes to a new place smoothly. */
  async glide(r) { const from = this.el.getBoundingClientRect(); this.place(r); if (calm()) return; const to = this.el.getBoundingClientRect(); this.el.classList.add('gliding'); await animate(this.el, [{ left: px(from.left), top: px(from.top), width: px(from.width), height: px(from.height) }, { left: px(to.left), top: px(to.top), width: px(to.width), height: px(to.height) }], { duration: 260 }); this.el.classList.remove('gliding'); this.onresize?.(); }

  focus(quiet) {
    if (this.min) return this.restore();
    if (hiddenApps.has(this.app.id)) wm.unhide(this.app.id);
    if (spaces[current] !== this.space) wm.go(spaces.indexOf(this.space));
    if (active === this && frontApp === this.app.id) return;
    if (active !== this) { active?.el.classList.remove('active'); active = this; this.el.classList.add('active'); this.el.style.zIndex = ++z; }
    frontApp = this.app.id;
    if (!quiet) this.onfocus?.();
    touch();
  }
  move(e) {
    if (this.full) return;
    this.focus();
    const start = this.rect(), was = this.zone; let zone = null, grabX;
    drag(e, {
      move: (ev, dx, dy, first) => {
        if (narrow()) return;
        if (first) { document.body.classList.add('moving'); if (was) { const share = (e.clientX - start.x) / start.w; this.zone = null; const b = this.before || start; this.place({ w: b.w, h: b.h }); grabX = b.w * share; } }
        const a = area();
        this.place({ x: was ? ev.clientX - grabX : start.x + dx, y: Math.max(a.y, start.y + dy) });
        zone = settings.get('edgeTile') || ev.altKey ? zoneAt(ev, ev.altKey) : null;
        showSnap(zone);
      },
      end: (ev, moved) => {
        document.body.classList.remove('moving'); showSnap(null);
        if (!moved) return;
        this.before = was ? this.before : { w: start.w, h: start.h, x: start.x, y: start.y };
        if (zone) { this.tile(zone, true); style.dropped?.(this, zone); } else { this.place({ x: clamp(this.x, 60 - this.w, innerWidth - 60), y: clamp(this.y, area().y, innerHeight - 60) }); touch(); }
      },
    });
  }
  resize(e, d) {
    if (this.full || narrow()) return;
    e.stopPropagation(); this.focus();
    const s = this.rect(), gap = settings.get('tileGap') + 5;
    const pairs = settings.get('tilePair') && this.zone ? wins.filter(v => v !== this && v.zone && v.space === this.space && !v.min).flatMap(v => {
      const r = v.rect(), out = [], overY = r.y < s.y + s.h && r.y + r.h > s.y, overX = r.x < s.x + s.w && r.x + r.w > s.x;
      const near = (p, q) => Math.abs(p - q) <= gap;
      if (d.includes('e')) { if (near(r.x, s.x + s.w)) out.push([v, 'w', r]); else if (near(r.x + r.w, s.x + s.w)) out.push([v, 'e', r]); }
      if (d.includes('w')) { if (near(r.x + r.w, s.x)) out.push([v, 'e', r]); else if (near(r.x, s.x)) out.push([v, 'w', r]); }
      if (d.includes('s')) { if (near(r.y, s.y + s.h)) out.push([v, 'n', r]); else if (near(r.y + r.h, s.y + s.h)) out.push([v, 's', r]); }
      if (d.includes('n')) { if (near(r.y + r.h, s.y)) out.push([v, 's', r]); else if (near(r.y, s.y)) out.push([v, 'n', r]); }
      return overX || overY || out.length ? out : [];
    }) : [];
    const stretch = (win, from, side, dx, dy) => {
      const r = { ...from };
      if (side.includes('e')) r.w = Math.max(win.minW, from.w + dx);
      if (side.includes('s')) r.h = Math.max(win.minH, from.h + dy);
      if (side.includes('w')) { r.w = Math.max(win.minW, from.w - dx); r.x = from.x + from.w - r.w; }
      if (side.includes('n')) { const top = area().y; dy = Math.max(dy, top - from.y); r.h = Math.max(win.minH, from.h - dy); r.y = from.y + from.h - r.h; }
      return r;
    };
    drag(e, {
      move: (ev, dx, dy) => {
        // neighbors stop the drag before they get too small
        for (const [v, side, r] of pairs) {
          if (side === 'w') dx = Math.min(dx, r.w - v.minW); if (side === 'e') dx = Math.max(dx, v.minW - r.w);
          if (side === 'n') dy = Math.min(dy, r.h - v.minH); if (side === 's') dy = Math.max(dy, v.minH - r.h);
        }
        this.place(stretch(this, s, d, dx, dy));
        for (const [v, side, r] of pairs) v.place(stretch(v, r, side, dx, dy));
        document.body.classList.add('moving');
      },
      end: () => { document.body.classList.remove('moving'); if (!pairs.length) { this.zone = null; this.draw(); } touch(); },
    });
  }
  tile(zone, dropped) { if (this.full) return; if (!dropped && !this.zone) this.before = this.rect(); this.zone = zone; this.glide(zoneRect(zone)); this.focus(); touch(); }
  untile() { this.zone = null; this.glide(this.before || this.rect()); touch(); }
  center() { const a = area(); this.zone = null; this.glide({ x: a.x + (a.w - this.w) / 2, y: a.y + (a.h - this.h) / 2 }); touch(); }
  zoom() {
    if (this.zone === 'zoom' || this.zone === 'fill') return this.untile();
    const a = area(), g = settings.get('tileGap'), [w, hh] = this.app.best || [1100, 2000];
    if (!this.zone) this.before = this.rect();
    this.zone = 'zoom'; const W = Math.min(w, a.w - g * 2), H = Math.min(hh, a.h - g * 2);
    this.glide({ w: W, h: H, x: clamp(this.x + (this.w - W) / 2, a.x + g, a.x + a.w - W - g), y: a.y + g }); touch();
  }
  titleTap() { ({ zoom: () => this.zoom(), fill: () => this.zone === 'fill' ? this.untile() : this.tile('fill'), min: () => this.minimize() })[settings.get('titleTap')](); }
  tileMenu() {
    if (narrow() || this.full) return;
    const icons = h('div.tile-pick', Object.keys(ZONE_NAMES).map(k => { const [c, r, cs, rs] = ZONES[k]; return h('button', { type: 'button', title: ZONE_NAMES[k], 'aria-label': ZONE_NAMES[k], onclick: () => { closeMenus(); this.tile(k); } }, h('i', { style: { left: `${c * 50}%`, top: `${r * 50}%`, width: `${cs * 50}%`, height: `${rs * 50}%` } })); }));
    openMenu([{ head: 'Move and resize' }, icons, '-', { t: 'Full screen', k: '⌃⌘F', run: () => this.toggleFull() }, { t: 'Zoom', run: () => this.zoom() }, { t: 'Center', run: () => this.center() }, this.zone && { t: 'Return to previous size', run: () => this.untile() }], { anchor: this.lights.lastChild });
  }
  toggleFull() {
    if (this.full) {
      const own = this.space; this.full = false; this.el.classList.remove('full');
      const home = spaces.includes(this.home) ? this.home : spaces.find(s => !s.full) || own;
      own.full = null; home.el.append(this.el); this.space = home; this.draw();
      spaces = spaces.filter(s => s !== own); own.el.remove(); current = spaces.indexOf(home); layout();
    } else {
      this.home = this.space; const s = newSpace(current + 1); s.full = this;
      s.el.append(this.el); this.space = s; this.full = true; this.el.classList.add('full'); this.draw(); wm.go(spaces.indexOf(s));
    }
    animate(this.el, [{ scale: .94, opacity: .4 }, { scale: 1, opacity: 1 }], { duration: 280 }); touch();
  }
  async minimize() {
    if (this.min || this.full) { if (this.full) this.toggleFull(); else return; }
    this.min = true; const from = this.el.getBoundingClientRect();
    if (active === this) { active = null; this.el.classList.remove('active'); wm.focusTop(this.app.id); }
    touch();
    await animate(this.el, (style.pour || pour)(from, wm.dockSpot?.(this)), { duration: 420, easing: 'cubic-bezier(.45,.05,.55,.95)' });
    if (this.min) this.el.hidden = true;
  }
  async restore() {
    if (!this.min) return;
    const spot = wm.dockSpot?.(this);
    this.min = false; this.el.hidden = false; this.space = spaces[current]; spaces[current].el.append(this.el);
    this.focus(); touch();
    await animate(this.el, (style.pour || pour)(this.el.getBoundingClientRect(), spot).reverse().map(({ offset, ...f }) => ({ ...f, ...(offset != null ? { offset: 1 - offset } : {}) })), { duration: 380, easing: 'cubic-bezier(.45,.05,.55,.95)' });
  }
  async close(force) {
    if (!force && this.canClose && !(await this.canClose())) return false;
    if (this.gone) return true;
    this.gone = true;
    if (this.full) this.toggleFull();
    closed.push({ app: this.app.id, arg: this.save?.() ?? null, ...this.rect() }); if (closed.length > 20) closed.shift();
    wins.splice(wins.indexOf(this), 1); this.onclose?.();
    if (active === this) { active = null; wm.focusTop(this.app.id); }
    if (settings.get('quitLast') && !wins.some(w => w.app === this.app)) running.delete(this.app.id);
    touch();
    await animate(this.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .95 }], { duration: 130 });
    this.el.remove();
    return true;
  }
}
/** The window pours into the dock, narrow end first. */
function pour(from, to) {
  to ||= { left: innerWidth / 2 - 20, top: innerHeight - 40, width: 40, height: 30 };
  const dx = to.left - from.left, dy = to.top - from.top, sx = to.width / from.width, sy = to.height / from.height, down = dockSide() === 'bottom';
  const base = { transformOrigin: '0 0' }, full = 'polygon(0% 0%,100% 0%,100% 50%,100% 100%,0% 100%,0% 50%)';
  const aim = clamp((to.left + to.width / 2 - from.left) / from.width * 100, 4, 96), n = k => `${aim - k}%`, p = k => `${aim + k}%`;
  const thin = down ? `polygon(0% 0%,100% 0%,${p(30)} 55%,${p(9)} 100%,${n(9)} 100%,${n(30)} 55%)` : full;
  return [{ ...base, transform: 'none', clipPath: full, opacity: 1, offset: 0 }, { ...base, transform: down ? `translate(0,${Math.max(0, dy * .2)}px) scale(1,.96)` : 'none', clipPath: thin, opacity: 1, offset: .42 }, { ...base, transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, clipPath: full, opacity: .35, offset: 1 }];
}
function zoneAt(e, anywhere) {
  const { clientX: x, clientY: y } = e, W = innerWidth, H = innerHeight, m = 8;
  if (anywhere) { const u = x / W, v = y / H, side = u < .5 ? 'l' : 'r'; return v < .28 ? 't' + side : v > .72 ? 'b' + side : u > .42 && u < .58 ? 'fill' : u < .5 ? 'left' : 'right'; }
  const l = x <= m, r = x >= W - m, t = y <= area().y - 4, b = y >= H - 3;
  if ((l || r) && y < H * .22) return l ? 'tl' : 'tr';
  if ((l || r) && y > H * .78) return l ? 'bl' : 'br';
  return l ? 'left' : r ? 'right' : t ? 'fill' : b && !style.noBottom ? 'bottom' : null;
}
function showSnap(zone) {
  let s = $('#snap');
  if (!zone) { s?.classList.remove('on'); return; }
  s ||= document.body.appendChild(glass(h('div', { id: 'snap' })));
  const r = zoneRect(zone); s.classList.add('on');
  Object.assign(s.style, { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h) });
}

function newSpace(at = spaces.length) { const s = { el: h('div.space') }; spaces.splice(at, 0, s); $('#spaces').append(s.el); layout(); return s; }
function layout() { spaces.forEach((s, i) => { s.el.style.translate = `${(i - current) * 104}% 0`; s.el.inert = i !== current; }); document.body.classList.toggle('has-full', !!spaces[current]?.full); changed.emit(); }

/** A window from another look or another screen, put where it can be reached. */
function fit(w) {
  if (!w || w.full) return; const a = area();
  if (ZONES[w.zone]) return w.place(zoneRect(w.zone)); if (w.zone === 'zoom') { w.zone = 'fill'; return w.place(zoneRect('fill')); } if (w.zone) { w.zone = null; Object.assign(w, w.before); }
  const W = Math.min(w.w, a.w - 16), H = Math.min(w.h, a.h - 16); w.place({ w: W, h: H, x: clamp(w.x, a.x + 8, a.x + a.w - W - 8), y: clamp(w.y, a.y + 8, a.y + a.h - H - 8) });
}
export const wm = {
  onChange: changed.on, onBounce: bounce.on, dockSpot: null,
  get active() { return active; }, get wins() { return wins; }, get frontApp() { return frontApp; }, get spaces() { return spaces; }, get current() { return current; }, get isAway() { return away; },
  isRunning: id => running.has(id), get running() { return [...running]; }, isHidden: id => hiddenApps.has(id),
  of: id => wins.filter(w => w.app.id === id),
  /** Visible windows on a desktop, front one first. */
  shown: (s = spaces[current]) => wins.filter(w => !w.min && w.space === s && !hiddenApps.has(w.app.id)).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex),

  start() { if (!spaces.length) newSpace(); addEventListener('resize', () => { for (const w of wins) { if (w.zone && ZONES[w.zone]) w.place(zoneRect(w.zone)); else w.draw(); } }); for (const id of ['dockSize', 'dockSide', 'dockHide', 'barHide', 'tileGap']) settings.on(id, () => wins.forEach(w => { if (w.zone && ZONES[w.zone]) w.place(zoneRect(w.zone)); else w.draw(); })); },
  /** Opens an app: a new window, or the one it already has. */
  open(id, arg, state) {
    const app = getApp(id); if (!app) return null;
    if (app.action) { app.action(); return null; }
    wm.backFromAway();
    const have = wm.of(id);
    if (app.single && have.length) { have[0].focus(); if (arg != null) have[0].onarg?.(arg); return have[0]; }
    if (!running.has(id)) { running.add(id); if (!state) bounce.emit(id); }
    hiddenApps.delete(id);
    const win = new Win(app, state);
    win.space = spaces[Math.min(state?.space ?? current, spaces.length - 1)]; win.space.el.append(win.el); wins.push(win);
    if (state?.zone) { win.zone = state.zone; win.before = state.before; }
    app.open(win, arg ?? undefined);
    if (state?.min) { win.min = true; win.el.hidden = true; } else if (win.space === spaces[current]) win.focus();
    win.draw();
    if (!state) animate(win.el, [{ opacity: 0, scale: .92 }, { opacity: 1, scale: 1 }], { duration: 200 });
    touch(); return win;
  },
  /** A click on an app in the dock, in Apps or in the switcher. */
  activate(id) {
    wm.backFromAway(); wm.unhide(id);
    const list = wm.of(id).filter(w => !w.min);
    if (list.length) { list.sort((a, b) => a.el.style.zIndex - b.el.style.zIndex); const here = list.filter(w => w.space === spaces[current]); (here.length ? here : list.slice(-1)).forEach(w => { w.el.style.zIndex = ++z; w.focus(); }); }
    else if (wm.of(id).length) wm.of(id).at(-1).restore();
    else wm.open(id);
  },
  focusTop(preferApp) {
    const list = wm.shown(), w = list.find(v => v.app.id === preferApp) || list[0];
    if (w && (w.app.id === preferApp || !preferApp || !running.has(preferApp))) { active = null; w.focus(); }
    else if (w && !wm.of(preferApp).length) { frontApp = preferApp; changed.emit(); }
    else changed.emit();
  },
  blur() { if (active) { active.el.classList.remove('active'); active = null; } frontApp = 'files'; changed.emit(); },
  async quit(id) {
    for (const w of wm.of(id)) if (!(await w.close())) return false;
    if (id !== 'files') running.delete(id);
    if (frontApp === id) { frontApp = 'files'; wm.focusTop(); }
    touch(); return true;
  },
  async closeAll(id) { for (const w of wm.of(id)) if (!(await w.close())) return; },
  hide(id) { hiddenApps.add(id); wm.of(id).forEach(w => { if (!w.min) w.el.hidden = true; }); if (active?.app.id === id) { active.el.classList.remove('active'); active = null; } frontApp = 'files'; const w = wm.shown()[0]; w ? w.focus() : changed.emit(); touch(); },
  hideOthers(id) { for (const r of running) if (r !== id && !hiddenApps.has(r)) { hiddenApps.add(r); wm.of(r).forEach(w => { if (!w.min) w.el.hidden = true; }); } touch(); },
  unhide(id) { if (!hiddenApps.delete(id)) return; wm.of(id).forEach(w => { if (!w.min) w.el.hidden = false; }); touch(); },
  showAll() { [...hiddenApps].forEach(wm.unhide); },
  reopen() { const c = closed.pop(); if (c) wm.open(c.app, c.arg, { ...c, space: current }); return !!c; }, get canReopen() { return closed.length > 0; },
  /** Next window of the same app. */
  cycle(back) { const list = wm.shown().filter(w => w.app.id === frontApp); if (list.length > 1) (back ? list[1] : list.at(-1)).focus(); },
  toDesktop() {
    away = !away; document.body.classList.toggle('away', away);
    for (const w of wm.shown()) { if (away) { const r = w.el.getBoundingClientRect(), left = r.left + r.width / 2 < innerWidth / 2; w.el.style.translate = `${left ? -r.right + 14 : innerWidth - r.left - 14}px 0`; } else w.el.style.translate = ''; }
    changed.emit();
  },
  backFromAway() { if (away) wm.toDesktop(); },
  go(i) { if (i < 0 || i >= spaces.length || i === current) return; wm.backFromAway(); current = i; if (active && active.space !== spaces[i]) { active.el.classList.remove('active'); active = null; } layout(); const top = wm.shown()[0]; if (!active && top) top.focus(); else if (!top) wm.blur(); touch(); },
  addSpace() { const s = newSpace(); touch(); return s; },
  removeSpace(i) { const s = spaces[i], plain = spaces.filter(v => !v.full); if (s.full) { s.full.toggleFull(); return; } if (plain.length < 2) return; const to = spaces[i - 1] && !spaces[i - 1].full ? spaces[i - 1] : plain.find(v => v !== s); wins.filter(w => w.space === s).forEach(w => { w.space = to; to.el.append(w.el); }); spaces.splice(i, 1); s.el.remove(); current = Math.min(current >= i && current ? current - 1 : current, spaces.length - 1); layout(); touch(); },
  sendTo(win, s) { if (win.full || s.full) return; win.space = s; s.el.append(win.el); if (active === win && s !== spaces[current]) { active = null; win.el.classList.remove('active'); wm.focusTop(); } touch(); },
  saveNow() {
    const plain = spaces.filter(s => !s.full);
    system.save('session', { spaces: plain.length, current: Math.max(0, plain.indexOf(spaces[current])), wins: wins.slice().sort((a, b) => a.el.style.zIndex - b.el.style.zIndex).map(w => ({ app: w.app.id, arg: w.save?.() ?? null, ...w.rect(), min: w.min, zone: w.zone, before: w.before, space: Math.max(0, plain.indexOf(w.full ? w.home : w.space)) })) });
  },
  /** Puts back the windows from last time. False when there were none. */
  restore() {
    const s = settings.get('reopen') && system.load('session'); if (!s?.wins?.length) return false;
    while (spaces.length < Math.min(9, s.spaces || 1)) newSpace();
    current = clamp(s.current || 0, 0, spaces.length - 1); layout();
    for (const w of s.wins) if (getApp(w.app)) { try { fit(wm.open(w.app, w.arg, w)); } catch (e) { console.error(e); } }
    return true;
  },
};
/** A small live picture of a window, for the dock, the overview and the switcher. */
export function thumb(win, maxW, maxH) {
  const r = win.full ? { w: innerWidth, h: innerHeight } : { w: win.el.offsetWidth || win.w, h: win.el.offsetHeight || win.h };
  const k = Math.min(maxW / r.w, maxH / r.h, 1), copy = win.el.cloneNode(true);
  const from = win.el.querySelectorAll('canvas'); copy.querySelectorAll('canvas').forEach((c, i) => { try { c.getContext('2d').drawImage(from[i], 0, 0); } catch { /* nothing drawn yet */ } });
  copy.querySelectorAll('iframe').forEach(f => f.remove()); copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  copy.hidden = false; copy.inert = true; copy.removeAttribute('style'); copy.classList.remove('active', 'full'); copy.classList.add('copy');
  Object.assign(copy.style, { left: 0, top: 0, width: px(r.w), height: px(r.h), transform: `scale(${k})`, transformOrigin: '0 0' });
  return h('div.thumb', { 'aria-hidden': true, style: { width: px(r.w * k), height: px(r.h * k) } }, copy);
}
