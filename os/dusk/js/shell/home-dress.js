// What stands on the home screen of this look: the widgets, a word on where it's kept, and the search.
import { card } from './sign.js';
import { clockWidget, monthWidget, noteWidget } from './home-widgets.js';

export const widgets = wide => [clockWidget(), monthWidget(), wide && noteWidget()].filter(Boolean);
export const kept = card;
export const FIND = { text: 'Search' };
