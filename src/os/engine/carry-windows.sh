#!/bin/bash
# Puts the libraries that the engine needs beside it, and nothing that Windows has itself.
set -euo pipefail
cd "$1"
for round in 1 2 3 4 5 6; do
  new=$(for f in *.exe *.dll; do [ -e "$f" ] && ldd "$f"; done | awk '$3 ~ /^\/ucrt64\/bin\// { print $3 }' | sort -u | while read -r f; do [ -e "$(basename "$f")" ] || echo "$f"; done)
  [ -n "$new" ] || break
  cp $new .
done
strip --strip-unneeded *.exe
# Which package of MSYS2 each one is from, with its version and license.
mkdir -p share
for f in *.dll; do pacman -Qqo "/ucrt64/bin/$f"; done | sort -u | while read -r p; do
  pacman -Qi "$p" | awk -F' : ' '/^Name|^Version|^URL|^Licenses/ { printf "%s\t", $2 } END { print "" }'
done > share/libraries.tsv
cat share/libraries.tsv
