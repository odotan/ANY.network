# ANY network

The website of ANY network: https://any.network

Every part of the site is a folder. `any.network/os` is ANY OS, and `os.any.network` leads there too: a rule in Cloudflare sends `NAME.any.network` to `any.network/NAME`. So a new part needs only a new folder, named in small letters, with an `index.html` in it. A name that has no folder yet gets `404.html`.

## What's here

- `index.html`: the front page. `404.html`: the page for names that have no folder. Both use `css/tokens.css` (colors, the font, the size unit) and `css/page.css` (everything else). `js/404.js` puts the name in the heading.
- `os/`: ANY OS, your own OS in any browser: one set of files with the look of a Mac or of Windows, kept on the device and saved online with a login of 13 words. It has its own change log and version, in `os/CHANGELOG.md` and `os/js/config.js`. The page about it is ANY OS's own on [aftpeople.net](https://aftpeople.net/#any-os), and the OS opens there too. `os/preview/`: the preview of the app that runs any system, which `sh src/os/tools/make-site.sh` puts together.
- `desktop/data/`: the server `any-data` at data.any.network, where a scrambled copy of an OS waits for its other devices. Cloudflare takes it from this folder. `desktop/sw.js` only removes an old address from browsers that kept it.
- `jonemo/`, `app/`, `puck/`: they only lead on to https://jonemo.com. `www/` leads to the front page.
- `lang/`: the languages of every page. The site opens in the visitor's own language, and a menu changes it; the pick is kept in the browser, and nothing is asked or sent anywhere for it. `lang.js` and `lang.css` are the same on every site, from [aftp](https://github.com/ODOTAN/aftp/tree/main/lang), where a README says how they work. `looks.js` and `looks.css` are for the inside of the two desktops and of the app's preview: they translate what those write, and leave alone what somebody wrote or named. One file for each language holds its words, with the English sentence as the key.
- `tools/lang.mjs`: `node tools/lang.mjs` checks that no sentence is missing in any language. `--list` writes them all.
- `images/`: from the original design. `link-preview.png`: the picture that shows when someone sends the link.
- `fonts/`: Nunito, from [google/fonts](https://github.com/google/fonts) at commit `d50d12f162efc7bde4ce60f64b03949c56c9f317`, cut down to Latin letters. Its license, the SIL Open Font License, is beside it.
- `CNAME`: the domain that GitHub Pages serves the site on. `.nojekyll`: every folder is served as it is.

Plain HTML, CSS and JavaScript. There's nothing to install or build, and nothing is loaded from other sites. Paths start with `/`, so to try it on your own computer, serve this folder: `python3 -m http.server`.

## Versions

Every change gets a new version, shown on the front page, and an entry in `CHANGELOG.md`. The same number goes after `?v=` on the style sheets and scripts, so that browsers fetch the new ones.
