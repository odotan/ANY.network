#!/bin/sh
# Puts the whole site together in a new folder: the page, the app's preview and
# both desktops, each taken as it is from its own folder.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
out=${1:?"Say where to put it, for example: tools/make-site.sh /tmp/any-os-site"}
[ ! -e "$out" ] || { echo "$out is there already; choose a new folder." >&2; exit 1; }
cp -r "$here/site" "$out"
mkdir "$out/app"
cp "$here/web/preview.html" "$out/app/index.html"
cp -r "$here/web/catalog.json" "$here/web/css" "$here/web/js" "$here/web/any-os" "$here/web/tiny" "$out/app/" # any-os is the Mac-style desktop
mkdir "$out/app/vendor" && cp -r "$here/web/vendor/v86" "$here/web/vendor/xterm" "$out/app/vendor/" # they run the tiny Linux
cp -r "${WINDOWS_STYLE:-$here/desktops/windows}" "$out/windows"
# The site's languages, inside the app's preview and both desktops. In the app itself they stay as they are.
for page in "$out/app/index.html" "$out/app/any-os/index.html" "$out/windows/index.html"; do
  awk '/^<\/head>/ { print "<link rel=\"stylesheet\" href=\"/lang/lang.css\">\n<link rel=\"stylesheet\" href=\"/lang/looks.css\">\n<script src=\"/lang/lang.js\"></script>\n<script src=\"/lang/looks.js\"></script>" } { print }' "$page" > "$page.new" && mv "$page.new" "$page"
done
echo "Ready in $out"
