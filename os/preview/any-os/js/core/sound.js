// Our own small sounds, made from tones, so there are no sound files to own.
import { settings } from './settings.js';
let ctx;
const SOUNDS = {
  start: [[262, 0, .5], [392, .12, .6], [523, .24, .9]],
  bell: [[880, 0, .18], [1175, .09, .3]],
  pop: [[420, 0, .06], [630, .04, .07]],
  drop: [[300, 0, .09], [180, .06, .14]],
  no: [[196, 0, .12], [185, .1, .16]],
};
export function play(name) {
  if (!settings.get('sounds') || !settings.get('volume')) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const loud = (settings.get('volume') / 100) ** 2 * .3;
    for (const [hz, at, len] of SOUNDS[name] || []) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = 'triangle'; o.frequency.value = hz;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
    }
  } catch { /* no sound here */ }
}
