#!/bin/bash
# Gets an Intel Mac ready to build the engine. Homebrew no longer has finished
# parts for Intel and would build a compiler's worth of them, for over an hour.
# So what is there stays as it is, and the one missing library is built here.
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
here=$(cd "$(dirname "$0")" && pwd); . "$here/versions.sh"
SLIRP=https://github.com/qemu/libslirp; SLIRP_VERSION=4.9.9; SLIRP_COMMIT=822342ad49160b59d73de802f2b93cb9d6ed0acc
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1 HOMEBREW_NO_INSTALL_UPGRADE=1
for f in ninja autoconf automake libtool pkgconf openssl@3 glib pixman spice-protocol jpeg-turbo libpng zstd; do
  brew list --versions "$f" || brew install --quiet --overwrite "$f"
done
keg=$(brew --cellar)/libslirp/$SLIRP_VERSION
if [ ! -e "$keg" ]; then
  work=$(mktemp -d); cd "$work"
  python3 -m venv tools; tools/bin/pip install -q meson==1.12.1
  take $SLIRP $SLIRP_COMMIT libslirp
  tools/bin/meson setup build libslirp --prefix="$keg" --buildtype=release
  ninja -C build install
  cp libslirp/COPYRIGHT "$keg/LICENSE"
fi
brew link --overwrite libslirp || true
pkg-config --modversion slirp glib-2.0 pixman-1 libpng libjpeg libzstd
