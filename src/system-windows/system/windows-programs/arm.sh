#!/usr/bin/env bash
# Windows programs on ARM. Nearly all of them are made for Intel and AMD chips, and so is the Wine we use:
# one Wine everywhere, so that one list says what works. FEX translates both while they run.
# The Intel files Wine needs lie in a folder of their own, where only FEX looks. Run while the image is made.
set -eu
root=/usr/share/windows-programs/intel; . /usr/lib/os-release
dnf -y install --setopt=install_weak_deps=False fex-emu
dnf -y install --forcearch=x86_64 --installroot="$root" --use-host-config --releasever="$VERSION_ID" --setopt=install_weak_deps=False --setopt=tsflags=noscripts \
  bash coreutils-single wine mesa-dri-drivers mesa-vulkan-drivers mesa-libGL mesa-libEGL
rm -rf "$root"/var/cache "$root"/var/lib/dnf "$root"/usr/share/{doc,man,locale}; dnf clean all
ls -l "$root"/usr/bin | grep -i wine; ls /usr/bin | grep -i fex; du -sh "$root"
# The install scripts were left out, and with them the plain name
cd "$root/usr/bin"; for name in wine64 wine-core wine32; do [ -e wine ] || [ ! -e "$name" ] || ln -s "$name" wine; done; [ -e wine ]
cat > /usr/bin/wine <<'W'
#!/bin/sh
export FEX_ROOTFS=/usr/share/windows-programs/intel
exec FEX "$FEX_ROOTFS/usr/bin/wine" "$@"
W
chmod 755 /usr/bin/wine
