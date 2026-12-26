// Our icons, and a tile in the same shape for every Linux app.
export * from '/js/art/app-icons.js?web';
import { appIcon as web } from '/js/art/app-icons.js?web';
import { h } from '/js/core/dom.js';
export const appIcon = (name, opts) => name?.startsWith('x:')
  ? h('span.app-ic.linux-ic', { 'aria-hidden': true }, h('img', { src: `any://icon/${encodeURIComponent(name.slice(2))}`, alt: '', draggable: false }))
  : web(name, opts);
