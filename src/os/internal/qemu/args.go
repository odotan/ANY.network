// Package qemu turns a system into a running QEMU, and talks to it.
package qemu

import (
	"crypto/sha256"
	"fmt"
	"strings"
)

// A Plan is everything that decides how QEMU is started. It holds no state,
// so the same plan always gives the same arguments.
type Plan struct {
	Guest    string // the name in the catalog
	Arch     string // of the system inside
	HostArch string
	HostOS   string // as Go names it: linux, darwin or windows
	Accel    string // whpx, hvf, kvm or tcg
	Name     string
	Memory   int // GB
	Cores    int
	MAC      string
	Code     string // the firmware
	Vars     string // the firmware's memory, for this system only
	Guarded  bool   // the firmware needs the chip's guarded mode
	Disk     string
	Image    string // an installer to start when the disk is empty
	Starter  string // the small disk that starts macOS
	Graphics bool   // Apple's own graphics, which this macOS knows
	TPM      string // the folder of its security chip, or ""
	TPMAt    string // the socket of swtpm, when QEMU doesn't play the chip itself
	Control  string // the socket for commands
	Screen   string // the socket for the screen
	Clip     bool
	Sound    bool
	Moment   string // start from this saved moment
}

func windows(guest string) bool { return strings.HasPrefix(guest, "windows") }
func macOS(guest string) bool   { return strings.HasPrefix(guest, "macos") }

// identity gives a system a number and a serial of its own, always the same ones.
func identity(mac string) (uuid, serial string) {
	b := sha256.Sum256([]byte("ANY OS " + mac))
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:16]), fmt.Sprintf("ANY%X", b[16:20])
}

// esc doubles commas, which QEMU otherwise reads as the end of a value.
func esc(path string) string { return strings.ReplaceAll(path, ",", ",,") }

// Accel is how a system runs: the other chip's systems are always translated.
func Accel(accel, arch, hostArch string) string {
	if arch != hostArch {
		return "tcg"
	}
	return accel
}

// Args are QEMU's arguments for a plan.
func Args(p Plan) ([]string, error) {
	var a []string
	add := func(s ...string) { a = append(a, s...) }
	device := func(s string) { add("-device", s) }
	arm, win, mac := p.Arch == "arm64", windows(p.Guest), macOS(p.Guest)

	accel := Accel(p.Accel, p.Arch, p.HostArch)
	cpu := "host"
	if accel == "tcg" {
		cpu = "max"
	}
	if win && !arm && accel == "kvm" {
		cpu += ",hv_relaxed,hv_spinlocks=0x1fff,hv_vapic,hv_time"
	}
	machine := "q35"
	if arm {
		machine = "virt,gic-version=max"
		if accel != "tcg" {
			machine = "virt"
		}
	}
	machine += ",pflash0=code,pflash1=vars"
	if p.Guarded {
		machine += ",smm=on" // keeps the system inside away from the Secure Boot keys
		add("-global", "driver=cfi.pflash01,property=secure,value=on")
	}
	add("-nodefaults", "-no-user-config", "-name", esc(p.Name), "-machine", machine, "-accel", accel, "-cpu", cpu,
		"-smp", fmt.Sprintf("cpus=%d,cores=%d,sockets=1", p.Cores, p.Cores), "-m", fmt.Sprintf("%dG", p.Memory),
		"-rtc", map[bool]string{true: "base=localtime", false: "base=utc"}[win])

	if p.Code == "" || p.Vars == "" {
		return nil, fmt.Errorf("the firmware for %s is missing", p.Arch)
	}
	add("-blockdev", "raw,node-name=code,read-only=on,file.driver=file,file.filename="+esc(p.Code),
		"-blockdev", "qcow2,node-name=vars,file.driver=file,file.filename="+esc(p.Vars))

	// The disk starts first. While it is empty the firmware moves on to the installer.
	add("-blockdev", "qcow2,node-name=disk,discard=unmap,file.driver=file,file.filename="+esc(p.Disk))
	switch {
	case win:
		device("nvme,drive=disk,serial=any-disk,bootindex=1") // Windows knows NVMe without a driver
	case mac:
		// macOS starts through its own small disk, which nothing may change.
		add("-blockdev", "raw,node-name=starter,read-only=on,file.driver=file,file.filename="+esc(p.Starter),
			"-device", "virtio-blk-pci,drive=starter,bootindex=1", "-device", "ide-hd,bus=ide.0,drive=disk,rotation_rate=1")
		uuid, serial := identity(p.MAC)
		add("-uuid", uuid, "-smbios", "type=1,serial="+serial, "-smbios", "type=2,serial="+serial+"MAIN", "-device", "isa-applesmc",
			"-global", "ICH9-LPC.disable_s3=1", "-global", "ICH9-LPC.disable_s4=1")
	default:
		device("virtio-blk-pci,drive=disk,bootindex=1")
	}
	device("qemu-xhci,id=usb")
	if p.Image != "" {
		format := "raw"
		if mac {
			format = "dmg"
		}
		add("-blockdev", format+",node-name=installer,read-only=on,file.driver=file,file.filename="+esc(p.Image))
		if arm || mac {
			device("usb-storage,bus=usb.0,drive=installer,removable=on,bootindex=2")
		} else {
			device("ide-cd,drive=installer,bootindex=2")
		}
	}

	add("-netdev", "user,id=net")
	switch {
	case win:
		device("e1000e,netdev=net,mac=" + p.MAC)
	case mac && !p.Graphics: // the old ones know this card
		device("e1000-82545em,netdev=net,mac=" + p.MAC)
	default:
		device("virtio-net-pci,netdev=net,mac=" + p.MAC)
	}

	switch {
	case mac && p.Graphics:
		device("apple-gfx-pci")
	case win && arm:
		device("ramfb")
	case win, mac:
		device("VGA,vgamem_mb=64")
	case arm:
		device("virtio-gpu-pci")
	default:
		device("virtio-vga")
	}
	device("usb-tablet,bus=usb.0")
	device("usb-kbd,bus=usb.0")
	if !win && !mac {
		device("virtio-rng-pci")
	}
	if p.Sound {
		if driver := map[string]string{"darwin": "coreaudio", "windows": "dsound", "linux": "pa"}[p.HostOS]; driver != "" {
			add("-audiodev", driver+",id=sound")
			if mac {
				device("usb-audio,bus=usb.0,audiodev=sound")
			} else {
				device("ich9-intel-hda")
				device("hda-duplex,audiodev=sound")
			}
		}
	}
	if p.Clip && !mac {
		add("-chardev", "qemu-vdagent,id=clip,name=vdagent,clipboard=on")
		device("virtio-serial-pci")
		device("virtserialport,chardev=clip,name=com.redhat.spice.0")
	}
	if p.TPM != "" {
		if p.TPMAt != "" {
			add("-chardev", "socket,id=tpmio,path="+esc(p.TPMAt), "-tpmdev", "emulator,id=tpm,chardev=tpmio")
		} else {
			add("-tpmdev", "libtpms,id=tpm,path="+esc(p.TPM))
		}
		if arm {
			device("tpm-tis-device,tpmdev=tpm")
		} else if accel == "whpx" { // it can't place the newer kind in memory
			device("tpm-tis,tpmdev=tpm")
		} else {
			device("tpm-crb,tpmdev=tpm")
		}
	}

	add("-display", "none", "-vnc", "unix:"+esc(p.Screen)+",power-control=off",
		"-qmp", "unix:"+esc(p.Control)+",server=on,wait=off")
	if p.Moment != "" {
		add("-S") // Start loads it, and then lets it go on
	}
	return a, nil
}
