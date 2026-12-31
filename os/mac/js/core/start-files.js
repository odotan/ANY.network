// The files a new desktop starts with, the same in every look.
const text = (parent, name, data, more) => ({ parent, name: LANG(name), kind: 'text', data, ...more });
const art = (name, id) => ({ parent: 'pictures', name: LANG(name), kind: 'image', data: 'art:' + id });
/** Written once, in the language of whoever starts this desktop. From then on they are their files. */
const lines = (...list) => list.map(t => { const [, mark, words, end] = /^(#+ |- |)(.*?)( \d+)?$/.exec(t); return mark + (words && LANG(words)) + (end || '') + '\n'; }).join('');
export const START_FILES = [
  text('desktop', 'Read me first.md', lines('# This is your OS', '',
    'It lives in your browser. Your files, notes and windows stay on this device until you say otherwise.', '',
    '## Try this',
    '- Drop files from your computer onto the desktop. On a phone, use Settings, My OS, Choose files.',
    '- Change the look with the Looks widget: like Windows, a Mac, an iPhone or Android. Your windows stay where they are.',
    '- Get your login in Settings, My OS, and open this same OS on another device.',
    '- Search finds apps, files, settings and even sums.', '',
    '## Look inside',
    'Every app can show its own code. All of it is open source.'), { tags: ['Blue'] }),
  { parent: 'desktop', name: LANG('Picnic'), kind: 'folder' },
  text('documents', 'Groceries.txt', lines('Bread', 'Olives', 'Tomatoes', 'Lemons', 'Coffee')),
  text('documents', 'Trip costs.txt', lines('Train 48', 'Hotel 210', 'Food 95', 'Museum 24')),
  art('Meadow, day.pic', 'meadow-light'), art('Meadow, night.pic', 'meadow-dark'), art('Ribbons.pic', 'ribbons-light'), art('Tide.pic', 'tide-dark'),
];
/** What stands in a page made here, word by word in the language. */
export const inWords = html => html.replace(/>([^<>]+)</g, (all, t) => `>${LANG(t)}<`);
