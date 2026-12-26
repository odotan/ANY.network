// The shared search, plus a picture for the bin, which here is also a thing on the desktop.
export * from './find.base.js';
import { fileIcon as shared } from './find.base.js';
import { files } from '../core/files.js';
import { trashIcon } from '../art/app-icons.js';
export const fileIcon = n => n.id === 'trash' ? trashIcon(files.in('trash').length > 0) : shared(n);
