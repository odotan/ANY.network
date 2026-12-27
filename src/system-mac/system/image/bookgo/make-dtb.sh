#!/bin/bash
# make-dtb.sh LINUX: the finished description of the Galaxy Book Go, from its source and a copy of Linux's own
# (git clone --depth 1 --branch v7.3 https://github.com/torvalds/linux). Needs cpp and dtc.
set -eu
cd "$(dirname "$0")"; n=sc7180-samsung-galaxy-book-go
cpp -nostdinc -I "$1/include" -I "$1/arch/arm64/boot/dts/qcom" -undef -D__DTS__ -x assembler-with-cpp $n.dts | dtc -q -I dts -O dtb -o $n.dtb -
sha256sum $n.dtb
