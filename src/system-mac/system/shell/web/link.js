// How the pages of the desktop talk with each other: say() to all, hear() from all.
const wire = new BroadcastChannel('any');
const ears = new Set();
wire.onmessage = e => { for (const fn of ears) fn(e.data); };
export const say = what => wire.postMessage(what);
export const hear = fn => { ears.add(fn); return () => ears.delete(fn); };
export const part = window.PART;
export const number = +new URLSearchParams(location.search).get('n') || 0;
