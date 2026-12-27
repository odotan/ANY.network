#!/bin/bash
# Builds the firmware that starts a system: one for Intel and AMD, one for Arm.
# Secure Boot and the security chip are in, and it needs nothing that only some
# computers give, so the same files work on Windows, Mac and Linux.
# On Ubuntu: build-essential nasm acpica-tools uuid-dev gcc-aarch64-linux-gnu python3
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
here=$(cd "$(dirname "$0")" && pwd); . "$here/versions.sh"
out=$(mkdir -p "${1:?Say where to put it}" && cd "$1" && pwd); src=${2:-$PWD/edk2}
if [ ! -e "$src" ]; then
  take $EDK2 $EDK2_COMMIT "$src"
  git -C "$src" submodule update -q --init --depth 1 --jobs 4
fi
cd "$src"
export WORKSPACE=$PWD PYTHON_COMMAND=python3 GCC_AARCH64_PREFIX=aarch64-linux-gnu-
make -s -C BaseTools -j"$(nproc)" >/dev/null 2>&1
set +u; . ./edksetup.sh BaseTools >/dev/null; set -u # its own word, or it reads ours
one() { # ARCH FILE WITH...
  build -q -n "$(nproc)" -t GCC -b RELEASE -a "$1" -p "$2" -D SECURE_BOOT_ENABLE=TRUE -D TPM2_ENABLE=TRUE -D TPM2_CONFIG_ENABLE=TRUE \
    -D NETWORK_IP6_ENABLE=TRUE -D NETWORK_HTTP_BOOT_ENABLE=TRUE -D NETWORK_TLS_ENABLE=TRUE "${@:3}"
}
one X64 OvmfPkg/OvmfPkgX64.dsc
one AARCH64 ArmVirtPkg/ArmVirtQemu.dsc
cp Build/OvmfX64/RELEASE_GCC/FV/OVMF_CODE.fd "$out/any-x86_64-code.fd"
cp Build/OvmfX64/RELEASE_GCC/FV/OVMF_VARS.fd "$out/any-x86_64-vars.fd"
arm=Build/ArmVirtQemu-AArch64/RELEASE_GCC/FV
cp $arm/QEMU_EFI.fd "$out/any-aarch64-code.fd"
cp $arm/QEMU_VARS.fd "$out/any-aarch64-vars.fd"
truncate -s 64M "$out"/any-aarch64-{code,vars}.fd # the size of QEMU's own chips for it
cp License.txt "$out/any-firmware-license.txt"
ls -l "$out"
