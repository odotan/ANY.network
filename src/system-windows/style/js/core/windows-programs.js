// Which Windows programs run here. This is the one list: the app shows it, search reads it,
// and the build writes it out for the real system (system/windows-programs/programs.json).
// Each line says who tried it and when. Nothing here is a promise by the program's maker.

export const CHECKED = 'Dec 26, 2026';
/** The Wine our own tries used, and the one the system will carry. */
export const TRIED_WITH = '10.0', CARRIES = '11.23';

export const KINDS = {
  works: { name: 'Works', glyph: 'check', tint: '#1f9d63' },
  partly: { name: 'Partly', glyph: 'eye', tint: '#c98a12' },
  no: { name: 'Not yet', glyph: 'x', tint: '#c8453f' },
  linux: { name: 'Has a Linux version', glyph: 'get', tint: '#2f6fe4' },
};

const SOURCES = {
  us: 'Tried by us, Dec 26, 2026',
  shani: 'Shani OS blog, May 2026',
  pyro: 'PyroSoft’s list of what Wine can’t run',
  tech: 'TechUnbloated with WineHQ’s ratings, Nov 2026',
  xda: 'XDA, Sep 2025',
  gist: 'Office on Linux guide, Oct 2026',
  dork: 'LinuxDork, Sep 2026',
  mike: 'ByteMike’s game list, Dec 2026',
  omg: 'OMG! Ubuntu, Dec 2026',
  hub: 'Flathub’s popular apps, Dec 2026',
};
const of = (kind, from, rows) => rows.map(([name, note = '', use = '']) => ({ name, kind, note, use, from: SOURCES[from] }));

export const PROGRAMS = [
  ...of('works', 'shani', [
    ['Notepad++'], ['WinRAR'], ['Total Commander'], ['Adobe Acrobat Reader'], ['FL Studio'], ['Clip Studio Paint'], ['Adobe Illustrator CS6'],
  ]),
  ...of('works', 'xda', [['PhotoFiltre 7', 'Opening pictures was slower than usual.'], ['Adobe Photoshop CS6', 'Installed and mostly worked. Some buttons didn’t refresh.']]),
  ...of('works', 'tech', [['Microsoft Office 2010', 'Rated Gold.']]),
  ...of('works', 'us', [
    ['Installers (.exe)', 'A normal setup program ran, and what it installed came up in the list of apps.'],
    ['7-Zip (command line)', 'Both the 64-bit and the 32-bit one packed and checked files.'],
    ['FFmpeg', 'Made and compressed a video.'],
    ['Qt Designer and Linguist 6.8', 'Opened, with all their panels.'],
    ['SUMO and netedit 1.29', 'A traffic simulator. Opened a map and drew it.'],
    ['Node.js 24', 'Runs and saves files. Its text didn’t reach another program in our try.'],
    ['esbuild', 'Built a file.'],
  ]),

  ...of('partly', 'gist', [['Microsoft Office 2016', 'Word, Excel and PowerPoint, with faults: some crashes, some saves that fail, no macros.', 'LibreOffice, ONLYOFFICE or Office on the web']]),
  ...of('partly', 'tech', [['Adobe Photoshop CC 2019 to 2024', 'Rated Silver.', 'GIMP or Krita']]),
  ...of('partly', 'shani', [['AutoCAD', '2018 and earlier are reported to work. Other lists say newer ones don’t.', 'FreeCAD or LibreCAD'], ['Ableton Live']]),
  ...of('partly', 'omg', [['Fortnite', 'A test version since Dec 2. It asks for Secure Boot and a signed Linux, so not on Macs.']]),

  ...of('no', 'tech', [['Microsoft 365 (Word, Excel, Outlook)', 'The newest desktop version doesn’t run properly.', 'Office on the web, in the browser'], ['Microsoft Office 2021', '', 'LibreOffice or ONLYOFFICE']]),
  ...of('no', 'xda', [['Affinity Photo 2', 'Its installer didn’t start.', 'GIMP or Krita'], ['Adobe Creative Cloud', 'Its installer didn’t start.'], ['WPS Office', 'Crashed while installing.', 'The makers’ Linux version']]),
  ...of('no', 'pyro', [
    ['SOLIDWORKS', '', 'FreeCAD'], ['Autodesk Revit'], ['Altium Designer', '', 'KiCad'], ['ArcGIS Pro', '', 'QGIS'], ['Power BI Desktop'], ['SQL Server Management Studio', '', 'DBeaver'],
    ['QuickBooks Desktop', '', 'QuickBooks on the web'], ['Quicken Classic', '', 'GnuCash'], ['Microsoft Access', '', 'LibreOffice Base'], ['Microsoft Project'], ['Microsoft Visio', '', 'LibreOffice Draw'],
    ['Antivirus, VPN and device drivers for Windows', 'Anything that has to sit inside Windows itself can’t run.'],
  ]),
  ...of('no', 'shani', [['CATIA'], ['Siemens NX']]),
  ...of('no', 'mike', [
    ['Valorant', 'Its cheat guard sits inside Windows.'], ['League of Legends', 'Blocked since 2024.'], ['Call of Duty: Warzone and Black Ops 6, 7', 'Its cheat guard sits inside Windows.'], ['Battlefield 6'], ['Apex Legends', 'Switched off by its makers in Oct 2024.'], ['EA Sports FC'],
    ['GTA Online', 'Blocked since Sep 2024.'], ['Rainbow Six Siege'], ['PUBG'], ['Destiny 2'], ['Rust'],
  ]),

  ...of('linux', 'hub', [
    ['Google Chrome'], ['Firefox'], ['Brave'], ['Steam', 'Runs most Windows games by itself.'], ['Discord'], ['Spotify'], ['VLC'], ['Telegram'], ['OBS Studio'], ['LibreOffice'], ['ONLYOFFICE'], ['Visual Studio Code'],
    ['GIMP'], ['Obsidian'], ['qBittorrent'], ['KiCad'], ['LocalSend'], ['Heroic', 'For games bought at Epic and GOG.'],
  ]),
];

/** The lines that fit what was typed; a name that starts with it comes first. */
export function lookUp(text) {
  const words = text.toLowerCase().replace(/\.(exe|msi)$/, '').split(/[^a-z0-9+#]+/).filter(w => w.length > 1 && !/^(setup|install|installer|x64|x86|win|win32|win64|portable)$/.test(w));
  if (!words.length) return text.trim() ? [] : PROGRAMS;
  return PROGRAMS.map(p => { const n = `${p.name} ${p.use}`.toLowerCase(); return [words.filter(w => n.includes(w)).length * 2 + (p.name.toLowerCase().startsWith(words[0]) ? 1 : 0), p]; })
    .filter(([s]) => s >= words.length * 2).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
}
