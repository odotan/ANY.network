#!/usr/bin/env bash
# Windows programs on ARM. Nearly all of them are made for Intel and AMD chips, and so is the Wine we use:
# one Wine everywhere, so that one list says what works. FEX translates both while they run.
# The Intel files Wine needs lie in a folder of their own, where only FEX looks. Run while the image is made.
set -eu
root=/usr/share/windows-programs/intel; get=$(mktemp -d); . /usr/lib/os-release
dnf -y install --setopt=install_weak_deps=False fex-emu cpio
# Unpacked, not installed: nothing in there runs by itself, so nothing has to be set up. dnf checks the signatures.
dnf -y download --resolve --alldeps --forcearch=x86_64 --arch=x86_64 --arch=noarch --releasever="$VERSION_ID" --setopt=install_weak_deps=False --destdir="$get" \
  wine mesa-dri-drivers mesa-vulkan-drivers mesa-libGL mesa-libEGL
rpmkeys --checksig "$get"/*.rpm | grep -v 'signatures OK' && exit 1
mkdir -p "$root"; cd "$root"
for rpm in "$get"/filesystem-*.rpm "$get"/*.rpm; do rpm2cpio "$rpm" | cpio -idmu --quiet; done
chmod -R u+rwX,go+rX .; ls "$get" | sort > /usr/share/windows-programs/intel-parts.txt
rm -rf "$get" ./var ./boot ./usr/share/doc ./usr/share/man ./usr/share/locale ./usr/lib/firmware ./usr/lib/modules; dnf clean all
ls -l usr/bin | grep -i wine; ls /usr/bin | grep -i fex; du -sh .
# The packages' install scripts give it its plain name. They didn't run.
for name in wine64 wine-core wine-wow64 wine32; do [ -e usr/bin/wine ] || [ ! -e "usr/bin/$name" ] || ln -s "$name" usr/bin/wine; done; [ -e usr/bin/wine ]
fex=$(command -v FEX || command -v FEXInterpreter)
cat > /usr/bin/wine <<W
#!/bin/sh
export FEX_ROOTFS=$root
exec $fex $root/usr/bin/wine "\$@"
W
chmod 755 /usr/bin/wine
