// The app on a real computer.
import { followLook } from './look.js';
import { liveHost } from './live-host.js';
import { makeApp } from './app.js';

const host = await liveHost(), app = makeApp(host);
document.body.append(app.el);
followLook(() => app.draw());
