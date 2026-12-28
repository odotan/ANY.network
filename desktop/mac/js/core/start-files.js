// The files a new desktop starts with, the same in both looks.
const text = (parent, name, data, more) => ({ parent, name, kind: 'text', data, ...more });
const art = (name, id) => ({ parent: 'pictures', name, kind: 'image', data: 'art:' + id });
export const START_FILES = [
  text('desktop', 'Read me first.md', `# This is your desktop

It lives in your browser. Your files, notes and windows stay on this device until you say otherwise.

## Try this
- Drop files from your computer onto the desktop. On a phone, use Settings, My desktop, Choose files.
- Change between the Mac look and the Windows look in Settings, My desktop. Your windows stay where they are.
- Get your phrase there too, and open this same desktop on another device.
- Search finds apps, files, settings and even sums.

## Look inside
Every app can show its own code. All of it is open source.
`, { tags: ['Blue'] }),
  { parent: 'desktop', name: 'Picnic', kind: 'folder' },
  text('documents', 'Groceries.txt', 'Bread\nOlives\nTomatoes\nLemons\nCoffee\n'),
  text('documents', 'Trip costs.txt', 'Train 48\nHotel 210\nFood 95\nMuseum 24\n'),
  art('Meadow, day.pic', 'meadow-light'), art('Meadow, night.pic', 'meadow-dark'), art('Ribbons.pic', 'ribbons-light'), art('Tide.pic', 'tide-dark'),
];
