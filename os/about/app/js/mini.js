// A small drawn desktop for each system: on its card, while it is set up and in
// the preview's window. One drawing for all of them, made of our own shapes.
import { h } from '../any-os/js/core/dom.js';
import { art } from '../any-os/js/art/wallpapers.js';

const WALL = { mac: 'meadow', windows: 'ribbons', linux: 'tide' };
const TILES = ['#2f6fe4', '#df5a49', '#0f8f8c', '#c98612', '#8653c9', '#3f8f4a', '#d1477f'];
const tiles = n => TILES.slice(0, n).map(c => h('i', { style: { '--c': c } }));

const page = () => h('div.m-page', h('span'), h('b'), h('s'), h('s'), h('s'));
const PARTS = {
  mac: () => [h('div.m-bar', h('b'), h('s'), h('s'), h('s'), h('u')), h('div.m-win.a', h('em.l'), page()), h('div.m-dock', tiles(7))],
  windows: () => [h('div.m-win.b', h('em.r'), page()), h('div.m-task', h('span', tiles(5)), h('u'))],
  linux: () => [h('div.m-bar', h('s'), h('u')), h('div.m-side', tiles(5)), h('div.m-win.c', h('em.r'), h('p', '~ $ ', h('q')), h('p.w'), h('p.w.x'))],
};
export function mini(system, { night } = {}) {
  const dark = night ?? document.documentElement.dataset.mode === 'dark';
  return h('div.mini', { class: system, 'aria-hidden': true, style: { 'background-image': `url("${art(WALL[system], dark)}")` } }, PARTS[system]());
}
