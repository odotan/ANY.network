#!/bin/bash
# Open this in macOS, once. It copies the files that this Mac's Wi-Fi and Bluetooth chip
# needs from your macOS to this stick, so that ANY OS can use them. It changes nothing on
# your Mac and sends nothing anywhere.
cd "$(dirname "$0")" || exit 1
clear
echo "Copying this Mac's Wi-Fi files to the stick..."
export COPYFILE_DISABLE=1
parts=(); for p in wifi bluetooth; do [ -d "/usr/share/firmware/$p" ] && parts+=("$p"); done
if [ ${#parts[@]} -gt 0 ] && tar -czf wifi-from-mac.tar.gz -C /usr/share/firmware "${parts[@]}"; then
  sync
  echo; echo "Done. Close this window, restart the Mac, and hold the Option key to start ANY OS from the stick."
else
  rm -f wifi-from-mac.tar.gz
  echo; echo "That didn't work. This Mac may not need it: try ANY OS from the stick, and look at the Wi-Fi sign at the top right."
fi
