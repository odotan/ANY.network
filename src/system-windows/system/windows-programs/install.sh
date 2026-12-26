#!/usr/bin/env bash
# Puts this part into a system image: install.sh [ROOT]. The packages in packages.txt come first.
set -eu
here="$(dirname "$(readlink -f "$0")")"; root="${1:-}"
install -Dm755 "$here/bin/open-windows-program" "$root/usr/bin/open-windows-program"
install -Dm644 "$here/share/look.reg" "$root/usr/share/windows-programs/look.reg"
install -Dm644 "$here/programs.json" "$root/usr/share/windows-programs/programs.json"
install -Dm644 "$here/share/windows-program.desktop" "$root/usr/share/applications/windows-program.desktop"
install -Dm644 "$here/share/ntsync.conf" "$root/usr/lib/modules-load.d/ntsync.conf"
# Ours answers a double-click, not the plain one that comes with Wine
list="$root/usr/share/applications/mimeapps.list"
grep -qs '^\[Default Applications\]' "$list" || printf '[Default Applications]\n' >>"$list"
for t in application/x-ms-dos-executable application/vnd.microsoft.portable-executable application/x-msdownload application/x-msi application/x-ms-shortcut application/x-bat; do
  grep -qsF "$t=" "$list" || sed -i "/^\[Default Applications\]/a $t=windows-program.desktop" "$list"
done
