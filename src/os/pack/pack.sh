#!/bin/bash
# Puts the app and its engine together as one download, for the computer it runs on.
#   bash pack.sh ENGINE OUT : ENGINE is the folder that engine/qemu.sh made.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
engine=$(cd "${1:?Say where the engine is}" && pwd); mkdir -p "${2:?Say where to put it}"; out=$(cd "$2" && pwd)
version=$(sed -n 's/.*"version": "\([0-9.]*\)".*/\1/p' "$here/web/catalog.json" | head -1)
chip=$(go env GOARCH); [ "$chip" != amd64 ] || chip=intel
case $(go env GOOS) in darwin) kind=Mac ;; windows) kind=Windows ;; *) kind=Linux ;; esac
[ $kind-$chip != Mac-arm64 ] || chip=apple
name="ANY-OS-$version-$kind-$chip"; work=$(mktemp -d); cd "$here"
papers() { cp THIRD-PARTY.md CHANGELOG.md "$1/"; cp web/tiny/licenses.txt "$1/tiny-linux-licenses.txt"; }

case $kind in
Mac)
  app="$work/ANY OS.app/Contents"; mkdir -p "$app/MacOS" "$app/Resources/papers"
  go build -trimpath -ldflags "-s -w" -o "$app/MacOS/anyos" ./cmd/anyos
  cp -R "$engine" "$app/Resources/qemu"; cp pack/any-os.icns "$app/Resources/"; papers "$app/Resources/papers"
  cat > "$app/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>ANY OS</string>
  <key>CFBundleIdentifier</key><string>network.any.os</string>
  <key>CFBundleExecutable</key><string>anyos</string>
  <key>CFBundleIconFile</key><string>any-os</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$version</string>
  <key>CFBundleVersion</key><string>$version</string>
  <key>LSMinimumSystemVersion</key><string>15.0</string>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
  codesign -f -s - "$work/ANY OS.app"; codesign --verify --strict "$work/ANY OS.app"
  ditto -c -k --keepParent "$work/ANY OS.app" "$out/$name.zip" ;;
Windows)
  app="$work/ANY OS"; mkdir -p "$app/papers"; icon=cmd/anyos/icon_windows.syso
  echo '1 ICON "pack/any-os.ico"' > "$work/icon.rc"; windres -O coff -i "$work/icon.rc" -o $icon
  go build -trimpath -ldflags "-s -w -H windowsgui" -o "$app/ANY OS.exe" ./cmd/anyos; rm $icon
  cp -R "$engine" "$app/qemu"; papers "$app/papers"
  (cd "$work" && powershell -NoProfile -Command "Compress-Archive -Path 'ANY OS' -DestinationPath any.zip") && mv "$work/any.zip" "$out/$name.zip" ;;
Linux)
  app="$work/any-os"; mkdir -p "$app/papers"
  go build -trimpath -ldflags "-s -w" -o "$app/any-os" ./cmd/anyos
  cp -R "$engine" "$app/qemu"; papers "$app/papers"
  tar -C "$work" -czf "$out/$name.tar.gz" any-os ;;
esac
ls -l "$out"
