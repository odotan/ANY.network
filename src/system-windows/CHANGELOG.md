# Change log

## 0.5.1 (Dec 26, 2026)
Windows programs on Macs with an M chip, and no question in the way of the first one.

- **M chips and ARM:** 64-bit Windows programs open. Wine finds its own parts there now. 32-bit ones, and with them many installers, don't open yet, and a message says so in plain words.
- Fixed: the first Windows program waited behind a question about Mono.
- Messages about Windows programs show in a small window when something goes wrong.
- **The new sign:** one hexagon, on Start and in Welcome.
- Files shows the size of a disk in GB.
- What opens Windows programs is tried alone first, on Intel and on ARM, in three minutes.

## 0.5.0 (Dec 26, 2026)
One system with ANY OS (Mac style): this one stands on it and adds its own style and Windows programs. Nothing is copied any more.

- **Files for two Macs**, the MacBook Pro of 2018 and the 12-inch MacBook, beside PC and ARM. All start from a USB stick and leave the computer's own disk alone.
- **Wi-Fi:** its sign on the taskbar opens the list of networks and asks for the password.
- **Keys** for sound and light, a time zone in Settings, and Linux apps that go dark with the desktop.
- **Buttons at the right** in Linux apps that draw their own title bar, too.
- Fixed: the first Windows program waited for a question about Mono, a part that was already here under an older name.
- The start-up test uses the desktop with the keyboard: Start, Files, a Windows program, an installer, and opening what it installed from Start.

## 0.4.3 (Dec 26, 2026)
The part that was missing for the desktop to start.

- Added the drawing library that the window manager asks for (OpenGL ES), and what opens pictures, PDF files, videos and text.
- The same list of packages as ANY OS (Mac style), plus what opens Windows programs.
- ARM: Wine's second part gets its plain name too, and a program that fails there says why.

## 0.4.2 (Dec 26, 2026)
The PC system builds, opens Windows programs and starts. Its desktop doesn't come up yet.

- What the desktop says while it starts goes into the system's own log, and a build that fails shows it.
- On ARM the Intel parts of Wine are unpacked beside the system, where only FEX looks.
- Intel Macs with T2: the start-up files are made again with the right driver, or the build stops.

## 0.4.1 (Dec 26, 2026)
Windows programs on ARM, and a disk that gets made.

- On ARM the same Wine is used as on every other computer, and FEX translates it and the program while they run.
- Each build now opens a Windows program and an installer before its disk is made, on ARM too.
- The disk is made on Ubuntu 24.04, since the newer one refuses one of the steps.

## 0.4.0 (Dec 26, 2026)
The system builds on GitHub, for PCs, Intel Macs and Macs with M chips.

- One recipe for three kinds of computer (`image/Containerfile`): PCs and older Intel Macs, Intel Macs with the T2 chip, and ARM, which runs in a virtual machine on every Mac with an M chip.
- Each build is started and tried before it is kept: the desktop has to come up, a Windows program has to open and an installer has to install.
- The full list of what is inside, with versions, licenses and homes, is written into the system and kept with each build.
- Sound and the rest of a person's own services share one line with the desktop, so that they find each other.
- It starts straight to the desktop. A screen for signing in comes later.

## 0.3.0 (Dec 26, 2026)
The desktop runs as a real one on Linux, with Windows programs in its windows.

- **Real system, first run** (`system/style/`): ANY OS's own program shows this style's taskbar, Start, Files and apps as the real desktop, with real files. Only the few pages that differ are here.
- **Frame for other programs:** Linux and Windows programs get the same title bar as our own windows, with their icon and name at the left and Minimize, Maximize and Close at the right.
- **Opening a Windows program:** a double-click in Files asks once whether you trust it, then opens it. An installer ran this way, and what it installed can be found in Start.
- Tried together on the real desktop: SUMO, netedit, Qt Designer and an installer.
- Files: a program says Program under Kind, and the drive shows the real disk's size on the real system.
- Start: a long app name has more room.

## 0.2.0 (Dec 26, 2026)
Windows programs: which ones work, and the part of the system that opens them.

- **Windows apps:** a new app with 70 programs and games: what works, what partly works, what doesn't yet and what to use instead, and what has a Linux version. Each line says who tried it and when.
- Double-click an .exe or .msi, or drop one in from your computer, and it says what is known about that program.
- **For the real system** (`system/windows-programs/`): a double-click opens the program or its installer with Wine. Drive C: is one folder in your home, and its Documents, Downloads and Pictures are your own. When a program doesn't open, a message says in plain words what it is missing.
- Tried with Wine 10.0 on Linux: 7-Zip, FFmpeg, Qt Designer, SUMO, Node.js, esbuild and an installer.
- The list is written once, in `js/core/windows-programs.js`; the build writes it out for the system too.

## 0.1.0 (Dec 26, 2026)
First desktop to try in the browser: the way Windows works, with our own name, icons, pictures and sounds. Built on ANY OS 0.4.0.

- **One code with ANY OS:** windows, files, menus, search, settings and all 12 apps are the same files. Only what is different lives here, in `style/`.
- **Taskbar and Start:** Start button, search, pinned and running apps with small live pictures, right-click lists, clock and quick settings. Start has pinned apps, all apps, recent files, power, and search as you type.
- **Windows:** title bar with Minimize, Maximize and Close at the right, menus inside the window, snapping to halves and corners, six layouts under Maximize, and the other windows offered for the space that is left.
- **Files:** an address you can press or type (C:\Users\Friend\Documents), a tree, details, a preview, This PC with the drive, and right-click menus with cut, copy, paste, rename and delete on top.
- **Keys of a PC:** Ctrl, Alt+Tab, Alt+F4, F2, Delete, Start with an arrow, and stand-ins for what a browser keeps for itself.
- **Terminal:** dir, type, copy, del and the rest, beside ls, cat, cp and rm.
- **Look:** icons without a tile, a taskbar and menus of frosted glass, and our own background, Kites, with a day and a night.
