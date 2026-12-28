#!/bin/sh
# Puts the preview of the app together in a new folder. any.network/os/preview is one, and ANY OS's page on aftpeople.net opens it.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
out=${1:?"Say where to put it, for example: tools/make-site.sh /tmp/any-os-preview"}
[ ! -e "$out" ] || { echo "$out is there already; choose a new folder." >&2; exit 1; }
mkdir -p "$out/vendor"
cp "$here/web/preview.html" "$out/index.html"
cp -r "$here/web/catalog.json" "$here/web/css" "$here/web/js" "$here/web/any-os" "$here/web/tiny" "$out/" # any-os is the Mac-style desktop
cp -r "$here/web/vendor/v86" "$here/web/vendor/xterm" "$out/vendor/" # they run the tiny Linux
# The site's languages. In the app itself the pages stay as they are.
for page in "$out/index.html" "$out/any-os/index.html"; do
  awk '/^<\/head>/ { print "<link rel=\"stylesheet\" href=\"/lang/lang.css\">\n<link rel=\"stylesheet\" href=\"/lang/looks.css\">\n<script src=\"/lang/lang.js\"></script>\n<script src=\"/lang/looks.js\"></script>" } { print }' "$page" > "$page.new" && mv "$page.new" "$page"
done
echo "Ready in $out"
