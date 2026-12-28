# ANY network

The website of ANY network: https://any.network

Every part of the site is a folder. `any.network/os` is ANY OS, and `os.any.network` leads there too: a rule in Cloudflare sends `NAME.any.network` to `any.network/NAME`. So a new part needs only a new folder, named in small letters, with an `index.html` in it. A name that has no folder yet gets `404.html`.

## What's here

- `index.html`: the front page. `404.html`: the page for names that have no folder. Both use `css/tokens.css` (colors, the font, the size unit) and `css/page.css` (everything else). `js/404.js` puts the name in the heading.
- `os/`: ANY OS. It has its own files, change log and version.
- `desktop/`: the ANY OS desktop as your own computer in any browser: one set of files with the look of a Mac or of Windows, kept on the device. It has its own change log and version, in `desktop/CHANGELOG.md` and `desktop/js/config.js`.
- `jonemo/`, `app/`, `puck/`: they only lead on to https://jonemo.com. `www/` leads to the front page.
- `images/`: from the original design. `link-preview.png`: the picture that shows when someone sends the link.
- `fonts/`: Nunito, from [google/fonts](https://github.com/google/fonts) at commit `d50d12f162efc7bde4ce60f64b03949c56c9f317`, cut down to Latin letters. Its license, the SIL Open Font License, is beside it.
- `CNAME`: the domain that GitHub Pages serves the site on. `.nojekyll`: every folder is served as it is.

Plain HTML, CSS and JavaScript. There's nothing to install or build, and nothing is loaded from other sites. Paths start with `/`, so to try it on your own computer, serve this folder: `python3 -m http.server`.

## Versions

Every change gets a new version, shown on the front page, and an entry in `CHANGELOG.md`. The same number goes after `?v=` on the style sheets and scripts, so that browsers fetch the new ones.
