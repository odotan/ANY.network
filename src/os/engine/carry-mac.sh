#!/bin/bash
# Puts the libraries that the engine needs in lib/ beside it, points it at them, and
# signs it for this computer with the one right it needs: to use the chip directly.
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
cd "$1"; mkdir -p lib share
own() { otool -L "$1" | awk 'NR > 1 { print $1 }' | grep -vE '^(/usr/lib|/System|@)' || true; }
programs="qemu-system-x86_64 qemu-system-aarch64 qemu-img"
strip -S -x $programs
todo=$programs
while [ -n "$todo" ]; do
  next=
  for f in $todo; do
    for l in $(own "$f"); do
      b=$(basename "$l")
      if [ ! -e "lib/$b" ]; then cp -L "$l" "lib/$b"; chmod u+w "lib/$b"; next="$next lib/$b"; echo "$l" >> lib/.from; fi
      case $f in lib/*) to=@loader_path/$b ;; *) to=@executable_path/lib/$b ;; esac
      install_name_tool -change "$l" "$to" "$f" 2>/dev/null
    done
    case $f in lib/*) install_name_tool -id "@loader_path/$(basename "$f")" "$f" 2>/dev/null ;; esac
  done
  todo=$next
done
# Libraries that point beside themselves: they were copied from a keg, so take the rest too.
if otool -L lib/*.dylib | grep -E '@rpath|/opt/homebrew|/usr/local' | grep -vE '^lib/'; then echo "A library still points elsewhere." >&2; exit 1; fi
# Which project each one is from, with its version and license.
mkdir -p share/licenses
while read -r l; do
  keg=$(readlink -f "$l" | sed -E 's|(.*/Cellar/[^/]+/[^/]+)/.*|\1|'); to=share/licenses/$(basename "$(dirname "$keg")"); mkdir -p "$to"
  find "$keg" -maxdepth 1 -type f \( -iname 'LICEN*' -o -iname 'COPYING*' \) -exec cp {} "$to/" \;
done < lib/.from
while read -r l; do brew list --versions "$(readlink -f "$l" | sed -E 's|.*/Cellar/([^/]+)/.*|\1|')"; done < lib/.from | sort -u > share/libraries.txt; rm lib/.from
cat share/libraries.txt
cat > /tmp/any-rights.plist <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>com.apple.security.hypervisor</key><true/></dict></plist>
P
for l in lib/*.dylib; do codesign -f -s - "$l"; done
codesign -f -s - qemu-img
for p in qemu-system-x86_64 qemu-system-aarch64; do codesign -f -s - --entitlements /tmp/any-rights.plist "$p"; done
