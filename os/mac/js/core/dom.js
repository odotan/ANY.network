// Small helpers to make page elements. Everything on screen is made with h().

/** h('button.tool', {title:'Back', onclick:fn}, 'text', element, [more]) */
export function h(tag, props, ...kids) {
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') { for (const c of String(v).split(' ')) if (c) el.classList.add(c); }
    else if (k === 'style') { for (const [p, q] of Object.entries(v)) if (q != null) el.style.setProperty(p, q); }
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.startsWith('aria') && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}

export function add(el, kids) {
  for (const kid of [kids].flat(9)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export function fill(el, ...kids) { el.replaceChildren(); return add(el, kids); }

/** Turns our own drawn SVG text into an element. Never pass text from a user. */
export function svg(text) {
  const t = document.createElement('template');
  t.innerHTML = text.trim();
  return t.content.firstElementChild;
}

export const $ = (q, from = document) => from.querySelector(q);
export const $$ = (q, from = document) => [...from.querySelectorAll(q)];
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const px = n => `${Math.round(n * 100) / 100}px`;
export const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const typing = el => !!el?.closest?.('input:not([type=range]):not([type=checkbox]),textarea,[contenteditable="true"]');

/** Plays an animation and always finishes, also when motion is off. */
export async function animate(el, frames, opts) {
  if (calm() || !el.animate) return;
  try { await el.animate(frames, { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)', ...opts }).finished; } catch { /* stopped early */ }
}

/** Follows a pointer from press to release: drag(e, {move, end}). */
export function drag(e, { move, end }) {
  const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
  let moved = false;
  const onMove = ev => {
    if (ev.pointerId !== id) return;
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    const first = !moved; moved = true;
    move?.(ev, dx, dy, first);
  };
  const onEnd = ev => {
    if (ev.pointerId !== id) return;
    removeEventListener('pointermove', onMove, true);
    removeEventListener('pointerup', onEnd, true);
    removeEventListener('pointercancel', onEnd, true);
    end?.(ev, moved, ev.type === 'pointercancel');
  };
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerup', onEnd, true);
  addEventListener('pointercancel', onEnd, true);
}

/** A press held on a touch screen acts like a right click. */
export function onContext(el, fn) {
  el.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); fn(e); });
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const stop = () => { clearTimeout(t); removeEventListener('pointermove', onMove, true); removeEventListener('pointerup', stop, true); };
    const onMove = m => { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 8) stop(); };
    const t = setTimeout(() => { stop(); swallowClick(); fn(e); }, 480);
    addEventListener('pointermove', onMove, true);
    addEventListener('pointerup', stop, true);
  });
}
export function swallowClick(ms = 900) {
  const eat = e => { e.stopPropagation(); e.preventDefault(); };
  addEventListener('click', eat, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', eat, true), ms);
}

/** A list of listeners: const e = emitter(); e.on(fn); e.emit(value) */
export function emitter() {
  const set = new Set();
  return { on(fn) { set.add(fn); return () => set.delete(fn); }, emit(...a) { for (const fn of [...set]) fn(...a); } };
}
export function later(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
