// The files a new home folder starts with: the shared ones, with this style's own first steps.
import { NAME } from './system.js';
import { START_FILES as SHARED } from './start-files.base.js';
const FIRST = `# Welcome to ${NAME}

A desktop that works the way you already know, and that belongs to everyone who uses it.

## Try this
- Press the Start key, or click Start, and type anything: an app, a file, a sum, a setting.
- Drag a window to the left edge of the screen. The others are offered for the right side.
- Rest the pointer on a window's Maximize button to see the layouts.
- Double-click a window's title bar.
- Right-click almost anything.
- Hold the Start key for a moment to see every shortcut.

## Look inside
Every app has "See how it's made" in its Help menu. It opens the app's own code.
`;
export const START_FILES = SHARED.map(f => f.name === 'Read me first.md' ? { ...f, data: FIRST } : f);
