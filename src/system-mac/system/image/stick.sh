#!/bin/bash
# stick.sh DISK.raw MACHINE: the last touches on a finished disk, so that it is a stick that
# starts anywhere and leaves nothing behind in the computer.
set -eu
disk=$1; here=$(dirname "$0")
part() { sfdisk -J "$disk" | python3 -c "import json,sys; print([p['start']*512 for p in json.load(sys.stdin)['partitiontable']['partitions'] if p['type'].startswith('C12A7328')][0])"; }
efi="$disk@@$(part)"; mdir -/ -b -i "$efi" ::/EFI
# Fedora's fallback program writes a start entry into the computer's memory and restarts. A stick must not.
mdel -i "$efi" ::/EFI/BOOT/fbx64.efi 2>/dev/null || true; mdel -i "$efi" ::/EFI/BOOT/fbaa64.efi 2>/dev/null || true
for g in grubx64.efi grubaa64.efi; do if mcopy -n -i "$efi" "::/EFI/fedora/$g" "/tmp/$g" 2>/dev/null; then mcopy -o -i "$efi" "/tmp/$g" "::/EFI/BOOT/$g"; fi; done
mdir -/ -b -i "$efi" ::/EFI/BOOT
# A small part that macOS and Windows show, with the one step there that Wi-Fi needs
case "$2" in t2) step="$here/stick" ;; bookgo) step="$here/bookgo/stick" ;; *) step= ;; esac
if [ -n "$step" ]; then
  truncate -s +68M "$disk"; sgdisk -e "$disk" >/dev/null; sgdisk -n 0:0:+64M -t 0:0700 -c 0:"ANY OS" "$disk" >/dev/null
  at=$(sfdisk -J "$disk" | python3 -c "import json,sys; print([p['start'] for p in json.load(sys.stdin)['partitiontable']['partitions'] if p.get('name')=='ANY OS'][0])")
  truncate -s 64M /tmp/any.fat; mkfs.vfat -F 32 -n "ANY OS" /tmp/any.fat >/dev/null
  mcopy -i /tmp/any.fat "$step"/* ::/; mdir -b -i /tmp/any.fat ::/
  dd if=/tmp/any.fat of="$disk" bs=512 seek="$at" conv=notrunc status=none; rm /tmp/any.fat
fi
sfdisk -l "$disk"
