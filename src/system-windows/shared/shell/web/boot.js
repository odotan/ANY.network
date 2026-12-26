// Joins this page to any-shell (window.host), then starts its part of the desktop.
const q = new URLSearchParams(location.search);
export const part = window.PART = q.get('part');
document.documentElement.dataset.part = part;
window.host = await new Promise(done => new QWebChannel(qt.webChannelTransport, c => done(c.objects.host)));
await import(`./part-${part}.js`);
