# Change log

## 0.7.0 (Dec 27, 2026)
**The app brings its own engine**, so nothing else has to be installed.

- **Our engine is QEMU 11.2.0**, built from its makers' source with two things added: a security chip (TPM 2.0) inside it, which Windows 11 asks for, and a start-up program with Secure Boot that works on every computer. It is built on GitHub for Windows, Windows on ARM, Intel Macs, Apple Macs and Linux, and every system in the list is started with it there.
- **A window of its own.** The app opens without tabs or an address, in Edge on Windows and in Chrome, Edge or Brave elsewhere, and in your browser when there is none of them.
- **Opened twice, it shows the one that runs.** Quit is in Settings, and turns your systems off first.
- **macOS on Intel Macs.** Tahoe 26, Sequoia 15, Sonoma 14 and Mojave 10.14 come from Apple's own server, and the app uses them only when Apple's signature fits. macOS itself is not changed.
- **macOS on Apple Macs** with Apple's own part: the newest that your Mac can run, installed from start to end by the app, in a window of its own.
- **Share a folder.** Turn it on for a system, and open the address it shows in the browser inside: one folder, "ANY OS shared" in your home folder, that both can put files in and take them from. Windows, macOS and Linux can add it as a network folder too. Nobody outside your computer can reach it.
- **Going back to a moment that was saved while a system was on** works again: it failed with "the system is off".
- **Tested as a whole:** on each kind of computer GitHub now uses the finished app like a person would, from getting a small Linux to deleting it.
- **A whole system from a file.** "Another one, from a file" takes a ready disk (.img or .qcow2) too, not only an installer. It is copied, and your file stays as it is.
- **Settings that work.** Pause the systems when the battery is low (10%), open the app when the computer starts, and show where the systems are kept.
- **On Windows** no black windows flash by any more, and the window for choosing a file opens in front.
- **It offers only what it can do by now.** A system that isn't ready says that it comes in a later version.

## 0.6.1 (Dec 27, 2026)
**Full speed on an ARM PC is tried once first.** The app adds a second entry to Windows's start list, turns full speed on in that one only, and has Windows use it for a single start. If the computer hangs, turn it off and on again, and everything is as it was. If it works, the app asks whether to keep it, and takes the extra entry away.

- The preview goes through all the steps: pick ARM PC and press **Turn on full speed**.
- Where Windows runs on its hypervisor already, nothing new can go wrong, so there it is turned on right away.
- Windows's start list is changed and put back for real in each test on GitHub's Windows computers, with Intel and ARM chips.

## 0.6.0 (Dec 27, 2026)
PCs with an ARM chip, such as a Samsung Galaxy Book Go with its Snapdragon.

- **A view of their own.** In "Run any system", pick ARM PC on the left, and how much memory it has. The app then shows what fits on it and how fast it runs.
- **Made for ARM runs at full speed, made for Intel runs slowly.** Windows 11 and Linux have versions for ARM, and ANY OS Mac style gets one. Whole systems made for Intel have to be translated. Single programs for Intel are better off in Windows 11 itself, which opens them on an ARM chip.
- **Small computers are told the truth.** A system that needs more memory than there is says so, and the app offers light ones first: Debian with a light desktop, and Alpine, new in the list, which is tiny and has words only.
- **A warning before full speed.** Windows has a part that lets the app reach the chip. In 2022 the owner of a Galaxy Book Go wrote that Windows no longer started after turning it on, so the app says that first and turns on nothing by itself.
- While a system is on there, a moment of it can't be saved. The app asks you to turn it off first.
- The app itself is built and tested on GitHub's Windows computer with an ARM chip too.

## 0.5.0 (Dec 27, 2026)
A real Linux runs inside the page now, in "Run any system".

- **Open Linux and type.** It is as small as Linux gets: words only, no internet, and about 400 commands. `try` shows a few to start with. It is fetched only when you open it, about 4 MB, and starts where it was already awake.
- **Your files stay.** What you save in its home folder is kept in your own browser, on your device, and is there on your next visit. Nothing is sent anywhere. **Start fresh** in the window's menu deletes it.
- **On a phone** there is a row with the keys that its keyboard lacks: Esc, Tab, Ctrl and arrows.
- Windows and macOS can't run in a browser, so their windows still say that they are only pictures.
- **All ours to build:** Linux 6.12.123, BusyBox 1.36.1 and musl 1.2.6 from their makers' source, with `tiny-linux/build.sh`. It runs on v86, and xterm.js draws the text.

## 0.4.3 (Dec 27, 2026)
- The logo's picture files hold only the picture now. They look exactly the same.

## 0.4.2 (Dec 27, 2026)
- **A new sign: one hexagon.** The flower of seven belongs to ANY network, and ANY OS is one cell of it. It is on the page, in the app, in both desktops, and in a new icon for the browser's tab and the phone's home screen.
- The link has a picture now when someone sends it.

## 0.4.1 (Dec 26, 2026)
- **The preview says what it is.** A system that you open there is only a picture of the app. Its window now says so, and has a button for each desktop that you can use right now, Mac style and Windows style.

## 0.4.0 (Dec 26, 2026)
ANY OS goes into the open: everything it is made of is in the public project of ANY network.

- **Source and page side by side:** the source is in `src/os/`, and the finished page is in `os/`, at any.network/os. The page works in any folder, since none of its links name an address.
- **Checked on four kinds of computer:** each change is built and tested on Linux, Windows, an Intel Mac and an Apple Mac. Every system is started there, on the chip itself where the computer allows it.
- **Finds QEMU's own files** beside whichever QEMU is used, on every kind of computer.
- **What others made** is listed with its licenses in `THIRD-PARTY.md`.

## Site 0.1.0 (Dec 26, 2026)
The page of ANY OS, in `site/`.

- One live window on top: the app's preview, the Mac-style desktop and the Windows-style desktop.
- What runs how fast, read from the app's own catalog, and what works today. Only the base pair, dark blue and light blue, and its inverse at night.
- `tools/make-site.sh` puts it together from the three folders, so nothing is kept twice.

## 0.3.0 (Dec 26, 2026)
The app is called **ANY OS**. It replaces the working name everywhere: the app, its windows, the preview page, the folder for the systems and the program's file.

- ANY OS is now the family. The app runs any system, and our own Mac-like system in it is called ANY OS Mac style.

## 0.2.0 (Dec 26, 2026)
The app itself starts to work: the same screens, now with an engine behind them.

- **Engine:** one program in Go, with nothing but Go's own library. It builds for Windows PCs, Intel Macs and Apple Macs from one source. It looks at the computer, keeps each system in a folder of its own, starts QEMU for it and shows its screen in a window.
- **Works, tried with a real Linux:** set up from a file, open, pause, go on, turn off, save a moment and go back to it, change memory and disk, delete.
- **Getting a system:** Ubuntu, Fedora and Debian come from their makers. A stopped download goes on where it was, and a file that doesn't match its makers' checksum is thrown away.
- **Safe:** the engine answers only this computer, and only the page that the app opened.
- **Clear when it is slow:** on a PC where Windows doesn't let the app reach the chip, one button turns that on.
- **Preview:** Windows and Linux open with their own installer, as they really do.

Not in it yet: ANY OS Mac style (waits for its first image), macOS, the security chip for Windows on a PC, sharing a folder, and a window of the app's own in place of the browser.

## 0.1.0 (Dec 26, 2026)
The first screens, to try in the browser. Working name: **ANY computer**, set in one place, `web/catalog.json`.

- **Systems:** Mac, Windows and Linux as three cards, each with its speed and one button. A bar under them shows who uses how much memory.
- **Setting up:** one sheet, already filled in. Linux, ANY OS and macOS come from their makers by themselves; for Windows you give the file from Microsoft.
- **In a window:** a running system opens in its own window, with pause, full screen, save this moment and turn off. ANY OS is the real desktop, live inside the window.
- **Speed:** what runs how fast on a Windows PC, an Intel Mac and an Apple Mac.
- **One catalog:** everything about systems and computers is in `web/catalog.json`, read by the screens and by the engine.
- The look (glass, buttons, icons, pictures) comes from ANY OS 0.4.0, unchanged, in `web/any-os/`.
