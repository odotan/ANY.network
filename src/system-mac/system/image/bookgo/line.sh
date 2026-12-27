#!/bin/bash
# line.sh DISK.raw: puts our description of the Galaxy Book Go on the start line of a finished disk. Done after the start
# test, because a virtual machine brings its own description and wouldn't start with this one. Needs root.
set -eu
disk=$1; here=$(cd "$(dirname "$0")" && pwd); loop=$(losetup -fP --show "$disk"); at=$(mktemp -d); trap 'umount "$at" 2>/dev/null || true; losetup -d "$loop"; rmdir "$at"' EXIT
for p in "$loop"p*; do mount "$p" "$at" 2>/dev/null || continue; [ -d "$at/loader/entries" ] && break; umount "$at"; done
[ -d "$at/loader/entries" ]
mkdir -p "$at/any-os"; cp "$here"/*.dtb "$at/any-os/bookgo.dtb"
for e in "$at"/loader/entries/*.conf; do grep -q '^devicetree' "$e" || echo "devicetree $(grep -qE '^linux /boot/' "$e" && echo /boot)/any-os/bookgo.dtb" >> "$e"; cat "$e"; done
ls -la "$at" "$at/any-os"; cat "$at"/grub2/grub.cfg | grep -nE "blscfg|devicetree|timeout" || true
