# Change log

## 0.6.2 (Dec 27, 2026)
Nothing new to see on the desktop. The ARM builds are tested on the kind of chip they are for.

- The start test for ARM imitates a Cortex-A76, the design inside the Snapdragon 7c, instead of a chip that doesn't exist yet. Firefox stopped on that one.
- A check that passed could also count as failed on ARM.

## 0.6.1 (Dec 27, 2026)
A file of its own for an ARM laptop: Samsung's Galaxy Book Go of 2021 with the Snapdragon 7c Gen 2.

- **Its description:** a computer with an ARM chip needs one to start Linux, and Linux has none for this one yet. Ours joins the work of two people who own one, and stands in `system/image/bookgo/` with its source.
- **Graphics and Wi-Fi:** they run on files that only the computer's own Windows has. "Files for ANY OS" on the stick, opened once in Windows, copies them to the stick.
- Not for the 5G model (Snapdragon 8cx Gen 2): nobody has shown Linux starting on it.
- Firefox has the same frame and three lights as every other window.
- Fixed: the list of shortcuts could open by itself on top of Find.
- Fixed: our own apps had a stand-in picture in the overview.
- Fixed: the desktop stopped as soon as it started on Fedora. A graphics library was missing from the recipe.

## 0.6.0 (Dec 27, 2026)
ANY OS on a USB stick, with a file of its own for two Macs: the MacBook Pro of 2018 and the 12-inch MacBook of 2017.

- **It leaves the computer alone:** started from a stick, the system itself refuses to write to the computer's own disks or to its start-up memory. Every build is checked for it: the test computer's disk is compared byte by byte afterwards.
- **MacBook Pro 2018:** the kernel of the t2linux project, for its keyboard, trackpad, sound and Touch Bar. Its Wi-Fi chip runs on files only macOS has, so the stick has "Wi-Fi for ANY OS" on it. Opened once in macOS, it copies them to the stick.
- **MacBook 12-inch:** a sound driver, because Linux itself only plays through the headphone socket there.
- **Wi-Fi:** the sign in the menu bar opens the list of networks, and asks for the password.
- **Keys:** sound, light, the light under the keys, and the overview and apps keys of a Mac keyboard work, with a small picture of how far they went.
- **Trackpad:** scrolling follows the fingers, a tap clicks, two fingers right-click.
- A time zone in Settings, and a question about it at the first start. Sharp on Retina screens.
- Fixed: icons inside the small pictures of other desktops in the overview were too big.

## 0.5.0 (Dec 26, 2026)
ANY OS is a real system now, not only a page in a browser. The same desktop, from the same files, draws a real computer's screen.

- **Real windows:** Linux apps open in windows with our frame, stand in our dock and menu bar, and go light and dark with it. The glass blurs what is really behind it.
- **Real files:** the desk and Files show the home folder. New folder, rename, move, the trash and undo work on the files themselves, and a file made by another program appears by itself.
- **Real computer:** volume, brightness, Wi-Fi, battery, sleep and shutting down go to the machine. Not tried on real hardware yet.
- Firefox is Web in the dock. The overview, moving, tiling and minimizing are done by KWin, the window manager.
- New windows open in the middle, each a step down from the last.
- **Base:** Fedora 44, as an image. An update comes whole and can be undone. The recipe is `system/image/Containerfile`: for PCs, for Intel Macs with the T2 chip, and for ARM.
- Welcome says what is still missing in the real system: installing to the computer's own disk, a name and password, an app store.

## 0.4.0 (Dec 26, 2026)
The name is now **ANY OS**, one of the ANY family (Ofir's name). It replaces us and usOS everywhere: page title, system menu, Welcome, About, the terminal, the welcome file and every app's About.

- **New sign:** six bright cells in the colors of the ANY family, held together by one of glass. It is in the menu bar, the dock, Welcome, About and the lock screen, and takes the place of the bear. It is drawn for ANY OS; the ANY logo itself is not changed.
- One name instead of two, written in one place, `js/core/system.js`:

```js
export const NAME = 'ANY OS';
```

- A welcome file saved under an earlier name gets the new title. Everything saved still opens.

## 0.3.0 (Dec 26, 2026)
The name is now **us**, and the system is **usOS** (Ofir's name). It shows in the page title, the system menu, Welcome, About, the terminal, the welcome file and every app's About.

- The name is written in one place, `js/core/system.js`:

```js
export const NAME = 'us';
export const SYSTEM = 'usOS';
```

- Everything saved in the browser under the first working name still opens.

## 0.2.0 (Dec 26, 2026)
All icons drawn again from the ground up.

- **One glass for every icon:** colored things stand behind frosted plates, blurred, with one lamp at the top left. The rules are at the top of `js/art/app-icons.js`, so new icons fit in.
- **Day and night:** each icon has a deeper tile for dark, and changes with it.
- **Small sizes:** each is one idea in two or three big shapes, clear at 16 pixels.
- The calendar icon shows today's date and month.
- Fixed: typing numbers in Find no longer also types them in an open calculator. A menu command could run twice after a small drag. The clock said 24 at midnight.

## 0.1.0 (Dec 26, 2026)
First desktop to try in the browser.

- **Glass:** one shared glass for the dock, menus, panels, sidebars and tool buttons. It frosts, lights up at the rim and, in Chrome, bends what is behind it. A slider goes from clear to solid.
- **Windows:** move, resize from every side, tile by dragging to edges and corners, resize tiled neighbors together, minimize into the dock, zoom, full screen, several desktops.
- **Dock and menu bar:** magnification, bounce, reorder, drag out to remove, live pictures of windows; menus for every app from one list.
- **Find, Apps, Overview, Controls, notifications, widgets, app switcher, shortcut sheet, lock screen.**
- **Apps:** Files, Web, Notes, Write, Calendar, Pictures, Draw, Calculator, Terminal, Activity, Settings, Welcome.
- **Look:** our own icons, logo, four wallpapers with a day and a night, and sounds made from tones.
