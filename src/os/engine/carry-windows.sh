#!/bin/bash
# Puts the libraries that the engine needs beside it, and nothing that Windows has itself.
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
cd "$1"
home=$MSYSTEM_PREFIX/bin # such as /ucrt64/bin, and /clangarm64/bin on ARM
for round in 1 2 3 4 5 6; do
  new=$(for f in *.exe *.dll; do if [ -e "$f" ]; then objdump -p "$f"; fi; done | tr -d '\r' | awk '/DLL Name:/ { print $3 }' | sort -u | while read -r f; do [ -e "$f" ] || [ ! -e "$home/$f" ] || echo "$home/$f"; done)
  [ -n "$new" ] || break
  cp $new .
done
strip --strip-unneeded *.exe
# Which package of MSYS2 each one is from, with its version and license.
mkdir -p share
for f in *.dll; do pacman -Qqo "$home/$f"; done | sort -u | while read -r p; do
  pacman -Qi "$p" | awk -F' : ' '/^Name|^Version|^URL|^Licenses/ { printf "%s\t", $2 } END { print "" }'
  texts=$MSYSTEM_PREFIX/share/licenses/${p#"${MINGW_PACKAGE_PREFIX:-}"-}
  if [ -d "$texts" ]; then mkdir -p share/licenses; cp -r "$texts" share/licenses/; fi
done > share/libraries.tsv
cat share/libraries.tsv
