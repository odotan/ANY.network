#!/bin/bash
# Builds any-mac, which runs macOS with Apple's own part, and signs it with the one right it needs.
#   bash build.sh QEMU : puts it beside the engine. On a Mac with an Apple chip.
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
here=$(cd "$(dirname "$0")" && pwd); out=$(cd "${1:?Say where the engine is}" && pwd)
swiftc -O -swift-version 5 -target arm64-apple-macos14.0 -framework AppKit -framework Virtualization -o "$out/any-mac" "$here/any-mac.swift"
strip -x "$out/any-mac"
rights=$(mktemp); cat > "$rights" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>com.apple.security.virtualization</key><true/></dict></plist>
P
codesign -f -s - --entitlements "$rights" "$out/any-mac"; rm "$rights"
echo "able: $("$out/any-mac" able)"
