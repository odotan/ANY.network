// The wallpapers, and pictures that come straight from the person's folders.
export * from '/js/art/wallpapers.js?web';
import { pictureSrc as web } from '/js/art/wallpapers.js?web';
export const pictureSrc = data => /^any:\/\/file\//.test(data || '') ? data : web(data);
