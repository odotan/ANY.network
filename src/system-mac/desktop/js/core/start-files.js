// The files a new home folder starts with.
import { NAME } from './system.js';
const text = (parent, name, data, more) => ({ parent, name, kind: 'text', data, ...more });
const art = (name, id) => ({ parent: 'pictures', name, kind: 'image', data: 'art:' + id });

export const START_FILES = [
  text('desktop', 'Read me first.md', `# Welcome to ${NAME}

A desktop that works the way you already know, and that belongs to everyone who uses it.

## Try this
- Press ⌘ Space (or ⌥ Space) and type anything: an app, a file, a sum, a menu command.
- Drag a window to the left edge of the screen, and another to the right.
- Double-click a window's title bar.
- Pick a file and press the Space bar.
- Hold ⌘ for a moment to see every shortcut.

## Look inside
Every app has "See how it's made" in its menu, next to Quit. It opens the app's own code.
`, { tags: ['Blue'] }),
  { parent: 'desktop', name: 'Picnic', kind: 'folder' },
  text('documents', 'The idea.md', `# The idea

The way a computer feels to use should not belong to one company.

If a good experience can be rebuilt in the open, then it can run on any machine, and the people who use it can make it better together.

## What we promise
1. It feels like home on the first day.
2. It runs on the computer you already have.
3. You can open every part of it and see how it works.
4. When something annoys you, you can change it, and share the change.
`, { tags: ['Green'] }),
  text('documents', 'Ideas for the group.md', `# Ideas for the group

- A keyboard layout tester
- Sleep sounds made by the people who use them
- A way to try someone else's setup for a day
`),
  text('documents', 'Groceries.txt', 'Bread\nOlives\nTomatoes\nLemons\nCoffee\n'),
  text('documents', 'Trip costs.txt', 'Train 48\nHotel 210\nFood 95\nMuseum 24\n'),
  text('downloads', 'My first page.html', `<h1>Hello</h1>
<p>This page lives in the Downloads folder. Open it in Write, change it, and open it again in Web.</p>
<p style="background:#ffe9a8;padding:16px;border-radius:12px">A yellow box.</p>
`),
  art('Meadow, day.pic', 'meadow-light'), art('Meadow, night.pic', 'meadow-dark'), art('Ribbons.pic', 'ribbons-light'), art('Tide.pic', 'tide-dark'),
  text('shared', 'What goes here.txt', 'Files in Shared are the ones you want other people on this computer to see.\n'),
];
