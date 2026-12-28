// The apps that come with the desktop. To add one: make a file here and list it.
import { defineApp } from '../shell/wm.js';
import { shell } from '../shell/shell.js';
import './files-app.js';
defineApp({ id: 'apps', name: 'Apps', about: 'Every app on this computer.', action: () => shell.apps() });
import './web.js';
import './notes.js';
import './write.js';
import './calendar.js';
import './pictures.js';
import './draw.js';
import './calculator.js';
import './terminal.js';
import './activity.js';
import './settings-app.js';
import './welcome.js';
import './viewer.js';
