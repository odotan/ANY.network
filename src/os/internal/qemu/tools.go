package qemu

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"any.network/anyos/internal/quiet"
)

// Tools finds QEMU and its firmware: first the ones that ship with the app,
// then the ones on the computer.
type Tools struct{ Dir string }

// Beside is where the app keeps its own QEMU.
func Beside() Tools {
	exe, err := os.Executable()
	if err != nil {
		return Tools{}
	}
	dir := filepath.Join(filepath.Dir(exe), "qemu")
	if inside := filepath.Join(filepath.Dir(exe), "..", "Resources", "qemu"); exists(inside) { // in a Mac app
		dir = inside
	}
	return Tools{dir}
}

func (t Tools) Program(name string) (string, error) {
	file := name
	if runtime.GOOS == "windows" {
		file += ".exe"
	}
	if t.Dir != "" {
		if p := filepath.Join(t.Dir, file); exists(p) {
			return p, nil
		}
	}
	if p, err := exec.LookPath(name); err == nil {
		return p, nil
	}
	for _, d := range []string{"/opt/homebrew/bin", "/usr/local/bin"} {
		if p := filepath.Join(d, file); exists(p) {
			return p, nil
		}
	}
	return "", fmt.Errorf("%s is missing", name)
}

func SystemProgram(arch string) string {
	if arch == "arm64" {
		return "qemu-system-aarch64"
	}
	return "qemu-system-x86_64"
}

// Firmware starts a system. Code is the same for all systems, Vars is what each
// one's own memory starts from.
type Firmware struct {
	Code, Vars string
	Guarded    bool // keeps its keys behind the chip's guarded mode (SMM)
}

// Starter is the small disk with OpenCore, which starts this version of macOS.
func (t Tools) Starter(version string) (string, error) {
	name := "any-opencore.img"
	if strings.HasPrefix(version, "10.") {
		name = "any-opencore-old.img"
	}
	if p := filepath.Join(t.Dir, "share", name); t.Dir != "" && exists(p) {
		return p, nil
	}
	return "", fmt.Errorf("what starts macOS (%s) is missing", name)
}

// The firmware's files: ours first, which has Secure Boot and works on every
// computer, then QEMU's own, then Ubuntu's and Debian's.
var firmware = map[string][]Firmware{
	"x86_64/uefi":   {{"any-x86_64-code.fd", "any-x86_64-vars.fd", false}, {"edk2-x86_64-code.fd", "edk2-i386-vars.fd", false}, {"/usr/share/OVMF/OVMF_CODE_4M.fd", "/usr/share/OVMF/OVMF_VARS_4M.fd", false}},
	"x86_64/secure": {{"any-x86_64-code.fd", "any-x86_64-vars.fd", false}, {"edk2-x86_64-secure-code.fd", "edk2-i386-vars.fd", true}, {"/usr/share/OVMF/OVMF_CODE_4M.ms.fd", "/usr/share/OVMF/OVMF_VARS_4M.ms.fd", true}},
	"arm64/uefi":    {{"any-aarch64-code.fd", "any-aarch64-vars.fd", false}, {"edk2-aarch64-code.fd", "edk2-arm-vars.fd", false}, {"edk2-aarch64-code.fd", "edk2-aarch64-vars.fd", false}, {"/usr/share/AAVMF/AAVMF_CODE.fd", "/usr/share/AAVMF/AAVMF_VARS.fd", false}},
	"arm64/secure":  {{"any-aarch64-code.fd", "any-aarch64-vars.fd", false}, {"/usr/share/AAVMF/AAVMF_CODE.ms.fd", "/usr/share/AAVMF/AAVMF_VARS.ms.fd", false}},
}

// Firmware finds the firmware for a kind of system. accel is how it will run:
// only KVM and translation have the guarded mode.
func (t Tools) Firmware(arch, kind, accel string) (Firmware, error) {
	program, err := t.Program(SystemProgram(arch))
	if err != nil {
		return Firmware{}, err
	}
	bin := filepath.Dir(program)
	// QEMU keeps its firmware beside itself, or in share next to its own folder.
	dirs := []string{filepath.Join(bin, "share"), filepath.Join(bin, "..", "share", "qemu"), filepath.Join(bin, "..", "share")}
	if kind == "opencore" { // its own starter does the rest
		kind = "uefi"
	}
	for _, f := range firmware[arch+"/"+kind] {
		if f.Guarded && accel != "kvm" && accel != "tcg" {
			continue
		}
		if strings.HasPrefix(f.Code, "/") {
			if exists(f.Code) && exists(f.Vars) {
				return f, nil
			}
			continue
		}
		for _, d := range dirs {
			if c, v := filepath.Join(d, f.Code), filepath.Join(d, f.Vars); exists(c) && exists(v) {
				return Firmware{c, v, f.Guarded}, nil
			}
		}
	}
	return Firmware{}, fmt.Errorf("the firmware for %s (%s) is missing", arch, kind)
}

// PlaysTPM says whether this QEMU has the security chip inside, as ours does.
// Others need swtpm beside them.
func (t Tools) PlaysTPM(arch string) bool {
	program, err := t.Program(SystemProgram(arch))
	if err != nil {
		return false
	}
	out, _ := quiet.It(exec.Command(program, "-tpmdev", "help")).CombinedOutput()
	return strings.Contains(string(out), "libtpms")
}

// Image runs qemu-img and gives back what it says when it fails.
func (t Tools) Image(args ...string) error {
	p, err := t.Program("qemu-img")
	if err != nil {
		return err
	}
	if out, err := quiet.It(exec.Command(p, args...)).CombinedOutput(); err != nil {
		return fmt.Errorf("%s", strings.TrimSpace(string(out)))
	}
	return nil
}

// DiskKind says what a file is when it holds a whole disk with a system on it,
// as "qcow2" or "raw", and "" when it is an installer.
func DiskKind(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()
	var first [4]byte
	if _, err := io.ReadFull(f, first[:]); err == nil && string(first[:]) == "QFI\xfb" {
		return "qcow2"
	}
	if e := strings.ToLower(filepath.Ext(path)); e == ".img" || e == ".raw" {
		return "raw"
	}
	return ""
}

// CopyDisk makes a disk of a system's own out of a file, of size GB at least.
// The file stays as it is.
func (t Tools) CopyDisk(kind, from, to string, size int) error {
	p, err := t.Program("qemu-img")
	if err != nil {
		return err
	}
	out, err := quiet.It(exec.Command(p, "info", "--output=json", "-f", kind, from)).Output()
	if err != nil {
		return errors.New("that file can't be read as a disk")
	}
	var is struct {
		Size    int64  `json:"virtual-size"`
		Backing string `json:"backing-filename"`
	}
	if json.Unmarshal(out, &is) != nil || is.Backing != "" { // it would pull in another file of the computer
		return errors.New("that disk is only a part of another one")
	}
	if err := t.Image("convert", "-f", kind, "-O", "qcow2", from, to); err != nil {
		return err
	}
	if is.Size < int64(size)<<30 {
		return t.Image("resize", "-q", to, fmt.Sprintf("%dG", size))
	}
	return nil
}

func exists(p string) bool { _, err := os.Stat(p); return err == nil }
