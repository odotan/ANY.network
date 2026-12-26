// The desk: wallpaper, the files on it and the widgets, behind every window.
import './look.js';
import '/js/apps/index.js';
import { startDesktop } from '/js/shell/desktop.js';
import { deskWidgets } from '/js/shell/panels.js';
import { shell } from '/js/shell/shell.js';
import { forward } from './forward.js';
startDesktop(); deskWidgets(); forward(shell);
