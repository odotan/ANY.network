// The real machine behind the desktop's one list of system things.
import { system } from '/js/core/system.js?web';
export { NAME, VERSION } from '/js/core/system.js?web';
export { system };
export const PREVIEW = false;
export const isMac = true;       // ⌘ is the key beside the space bar, on every computer

export let machine = JSON.parse(host.machine);
const read = () => { system.battery = machine.battery || null; };
read();
host.machineChanged.connect(() => { machine = JSON.parse(host.machine); read(); system.changed.emit(); });
Object.defineProperty(system, 'online', { get: () => machine.online !== false });
Object.defineProperty(system, 'network', { get: () => machine.network });
Object.defineProperty(system, 'machine', { get: () => machine });
system.copyText = async text => { host.copyText(text); return true; };
system.real = true;         // it runs on the computer itself, not in a browser
system.fullScreen = async () => { host.kwin('Window Fullscreen'); return true; };
system.restart = () => host.power('restart');
