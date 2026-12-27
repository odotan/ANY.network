# What the engine is made of. Each is an exact commit of its makers' own project.
QEMU=https://github.com/qemu/qemu;              QEMU_VERSION=11.2.0            QEMU_COMMIT=88504569ca0b866453260fbc01f7990bbbf40b47
EDK2=https://github.com/tianocore/edk2;         EDK2_VERSION=edk2-stable202608 EDK2_COMMIT=2970e5699ba6267f3384ffab20f96647578aebc8
LIBTPMS=https://github.com/stefanberger/libtpms; LIBTPMS_VERSION=0.10.2         LIBTPMS_COMMIT=03ff2481e133540be3b3ffe3daa1483d2a73d967

# take PROJECT COMMIT FOLDER: gets one commit, which git checks by its name.
take() {
  git init -q "$3" && git -C "$3" fetch -q --depth 1 "$1" "$2" && git -C "$3" checkout -q FETCH_HEAD
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ]
}
