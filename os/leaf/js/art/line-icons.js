// The apps of this look: one line on a round ground, in two colors that its style sheet sets.
import { h } from '../core/dom.js';
const P = {
  calendar: 'M5 6.5h14V19H5zM5 10.5h14M9 4.5v4M15 4.5v4', files: 'M4 7.5A1.5 1.5 0 0 1 5.5 6H10l2 2.5h6.5A1.5 1.5 0 0 1 20 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z', notes: 'M6 4.5h12V15l-4.5 4.5H6zM13.5 19.5V15H18M9 9h6M9 12.5h3',
  pictures: 'M4.5 6h15v12.5h-15zM4.5 16 9 11.5l4 4 2.5-2.5 4 4M15 9.800h.1', web: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c5 5 5 11 0 16M12 4c-5 5-5 11 0 16', write: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  draw: 'M18.5 4.5l-8 9M10.5 13.5c-3-.5-3.5 2-4 3.5-.3 1-1 1.5-2 2 4 1 8 0 7.5-3.5z', calculator: 'M6.5 4h11v16h-11zM9.5 7.5h5M9.5 12h.1M12 12h.1M14.5 12h.1M9.5 15.5h.1M12 15.5h.1M14.5 15.5h.1', activity: 'M4 12.5h4l2.5-6 3.5 11 2.5-5H20',
  terminal: 'M5 7l5 5-5 5M12 17.5h7', settings: 'M5 8h7M16 8h3M14 6v4M5 16h3M12 16h7M10 14v4', welcome: 'M12 4l7 4v8l-7 4-7-4V8z', apps: 'M6 6h.1M12 6h.1M18 6h.1M6 12h.1M12 12h.1M18 12h.1M6 18h.1M12 18h.1M18 18h.1', find: 'M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14.5 14.5 19 19',
};
export function lineIcon(name) {
  const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24"><path d="${P[name] || P.welcome}"/></svg>`;
  return h('span.app-ic.line-ic', { 'aria-hidden': true, class: name === 'apps' ? 'dots' : '' }, t.content);
}
