import { settings } from '../core/settings.js';
/** Under the other widgets, on the left. */
export const place = () => { const free = settings.get('widgets') && innerWidth >= 900 ? settings.get('widgetSpots').filter(w => w[2] == null).map(w => w[1] + 1) : []; return { left: '22px', top: `${50 + Math.ceil(Math.max(0, ...free) / 2) * 172}px` }; };
