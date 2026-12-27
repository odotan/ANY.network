package qemu

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"

	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/computer"
	"any.network/anyos/internal/get"
	"any.network/anyos/web"
)

func plan(guest, arch string) Plan {
	return Plan{Guest: guest, Arch: arch, HostArch: arch, HostOS: "darwin", Accel: "hvf", Name: "Test", Memory: 4, Cores: 2, MAC: "52:54:00:00:00:01",
		Code: "/f/code", Vars: "/f/vars", Disk: "/d/disk", Control: "/s/c", Screen: "/s/s"}
}

func has(t *testing.T, a []string, want ...string) {
	t.Helper()
	all := strings.Join(a, " ")
	for _, w := range want {
		if !strings.Contains(all, w) {
			t.Errorf("no %q in %s", w, all)
		}
	}
}

func TestOwnChipRunsDirectly(t *testing.T) {
	for _, accel := range []string{"hvf", "whpx", "kvm"} {
		p := plan("linux", "x86_64")
		p.Accel = accel
		a, err := Args(p)
		if err != nil {
			t.Fatal(err)
		}
		has(t, a, "-accel "+accel, "-cpu host")
	}
}

func TestOtherChipIsTranslated(t *testing.T) {
	p := plan("linux", "x86_64")
	p.HostArch = "arm64"
	a, _ := Args(p)
	has(t, a, "-accel tcg", "-cpu max")
}

func TestWindowsNeedsNoExtraDrivers(t *testing.T) {
	p := plan("windows", "x86_64")
	p.TPM = "/s/tpm"
	a, _ := Args(p)
	has(t, a, "nvme,drive=disk", "e1000e", "libtpms,id=tpm,path=/s/tpm", "tpm-crb", "base=localtime")
	if slices.ContainsFunc(a, func(s string) bool { return strings.HasPrefix(s, "virtio-blk") || strings.HasPrefix(s, "virtio-net") }) {
		t.Error("Windows can't start from a virtio disk without a driver")
	}
	p = plan("windows-arm", "arm64")
	p.TPM, p.TPMAt = "/s/tpm", "/s/tpm.sock"
	a, _ = Args(p)
	has(t, a, "ramfb", "path=/s/tpm.sock", "tpm-tis-device", "-machine virt")
}

func TestMacOSGetsWhatAMacHas(t *testing.T) {
	p := plan("macos-intel", "x86_64")
	p.Starter, p.Image, p.Graphics, p.Sound, p.Clip = "/f/starter.img", "/i/a.dmg", true, true, true
	a, _ := Args(p)
	has(t, a, "drive=starter,bootindex=1", "dmg,node-name=installer,read-only=on", "isa-applesmc", "apple-gfx-pci", "virtio-net-pci", "usb-audio", "type=1,serial=ANY")
	if all := strings.Join(a, " "); strings.Contains(all, "osk=") || strings.Contains(all, "virtio-serial") {
		t.Error("macOS gets something that it shouldn't:", all)
	}
	one, _ := identity("52:54:00:00:00:01")
	if two, _ := identity("52:54:00:00:00:02"); one == two || len(one) != 36 {
		t.Error("two systems have the same number", one, two)
	}
	p.Graphics = false
	a, _ = Args(p)
	has(t, a, "e1000-82545em", "-device VGA")
}

func TestDiskComesBeforeTheInstaller(t *testing.T) {
	p := plan("linux", "x86_64")
	p.Image = "/i/a,b.iso"
	a, _ := Args(p)
	has(t, a, "drive=disk,bootindex=1", "drive=installer,bootindex=2", "a,,b.iso")
}

// Every system in the catalog that QEMU runs has to start with the QEMU that is
// here, translated, so that any computer can check all of them. The ones for
// this computer's own chip have to start on the chip too, where it lets us.
func TestEverySystemStarts(t *testing.T) {
	c, _, err := catalog.Load(web.Files)
	if err != nil {
		t.Fatal(err)
	}
	here := computer.Look(t.TempDir())
	t.Logf("%s, %s, %s", here.Kind, here.Chip, here.Accel)
	for name, g := range c.Guests {
		if g.Engine != "qemu" || g.Firmware == "opencore" {
			continue
		}
		t.Run(name, func(t *testing.T) { starts(t, name, g, here, "tcg") })
		if g.Arch == here.Arch && here.Accel != "tcg" {
			t.Run(name+"/"+here.Accel, func(t *testing.T) { starts(t, name, g, here, here.Accel) })
		}
	}
}

func starts(t *testing.T, name string, g catalog.Guest, here computer.Computer, accel string) {
	r, _, off := turnOn(t, name, g, here, accel, nil)
	time.Sleep(time.Second) // long enough for its first steps on the chip
	var s struct{ Status string }
	if err := r.Control.Do("query-status", nil, &s); err != nil || s.Status != "running" {
		t.Error(s, err)
	}
	off()
}

// turnOn starts a system in a folder of its own, and gives back how to end it.
func turnOn(t *testing.T, name string, g catalog.Guest, here computer.Computer, accel string, change func(*Plan)) (r *Run, dir string, end func()) {
	t.Helper()
	tools := Tools{Dir: os.Getenv("ANY_QEMU")}
	fw, err := tools.Firmware(g.Arch, g.Firmware, Accel(accel, g.Arch, here.Arch))
	if err != nil {
		t.Skip(err)
	}
	dir, err = os.MkdirTemp("", "any-") // short, because a socket's address may be
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	p := plan(name, g.Arch)
	p.HostArch, p.HostOS, p.Accel, p.Memory, p.Guarded, p.Clip = here.Arch, here.OS, accel, 1, fw.Guarded, true
	p.Code, p.Vars, p.Disk = fw.Code, filepath.Join(dir, "vars"), filepath.Join(dir, "disk")
	p.Control, p.Screen = filepath.Join(dir, "c"), filepath.Join(dir, "s")
	if g.TPM {
		if _, err := tools.Program("swtpm"); err == nil || tools.PlaysTPM(g.Arch) {
			p.TPM, p.TPMAt = filepath.Join(dir, "tpm"), filepath.Join(dir, "t")
		} else {
			t.Log("without its security chip: ", err)
		}
	}
	if change != nil {
		change(&p)
	}
	if err := tools.Image("create", "-q", "-f", "qcow2", p.Disk, "1G"); err != nil {
		t.Fatal(err)
	}
	if err := tools.Image("convert", "-f", "raw", "-O", "qcow2", fw.Vars, p.Vars); err != nil {
		t.Fatal(err)
	}
	ended := make(chan error, 1)
	r, err = Start(tools, p, dir, nil, func(_ *Run, e error) { ended <- e })
	if err != nil {
		t.Fatal(err)
	}
	return r, dir, func() {
		r.Off(time.Millisecond)
		if err := <-ended; err != nil {
			t.Error(err)
		}
	}
}

// TestShowsItsScreen starts the system in the file that ANY_BOOT names and
// writes what its screen shows after ANY_WAIT to ANY_SHOTS, for a person to
// look at. ANY_GUEST says which system of the catalog it is.
func TestShowsItsScreen(t *testing.T) {
	image, shots, name := os.Getenv("ANY_BOOT"), os.Getenv("ANY_SHOTS"), os.Getenv("ANY_GUEST")
	if image == "" {
		t.Skip("no ANY_BOOT")
	}
	c, _, err := catalog.Load(web.Files)
	if err != nil {
		t.Fatal(err)
	}
	wait, err := time.ParseDuration(os.Getenv("ANY_WAIT"))
	if err != nil {
		t.Fatal(err)
	}
	here := computer.Look(t.TempDir())
	r, _, off := turnOn(t, name, c.Guests[name], here, here.Accel, func(p *Plan) { p.Image, p.Memory = image, 2 })
	time.Sleep(wait)
	shot := filepath.Join(shots, name+".png")
	if err := r.Control.Do("screendump", map[string]any{"filename": shot, "format": "png"}, nil); err != nil {
		t.Error(err)
	}
	if here.OffForMoments {
		t.Log("no moments while it is on")
	} else if err := r.Control.Save("any"); err != nil {
		t.Error("a moment while it is on: ", err)
	}
	off()
}

// TestShowsMacOS gets the macOS that ANY_MACOS names from Apple, starts its
// installer, and writes what the screen shows to ANY_SHOTS. Only on a Mac.
func TestShowsMacOS(t *testing.T) {
	version, shots := os.Getenv("ANY_MACOS"), os.Getenv("ANY_SHOTS")
	if version == "" || runtime.GOOS != "darwin" {
		t.Skip("no ANY_MACOS, or not a Mac")
	}
	c, sources, err := catalog.Load(web.Files)
	if err != nil {
		t.Fatal(err)
	}
	starter, err := Tools{Dir: os.Getenv("ANY_QEMU")}.Starter(version)
	if err != nil {
		t.Fatal(err)
	}
	image, err := get.Fetch(context.Background(), sources[version]["x86_64"], t.TempDir(), func(int64, int64) {})
	if err != nil {
		t.Fatal(err)
	}
	here := computer.Look(t.TempDir())
	r, dir, off := turnOn(t, "macos-intel", c.Guests["macos-intel"], here, here.Accel, func(p *Plan) {
		p.Image, p.Starter, p.Memory, p.Graphics = image, starter, 4, version[:2] != "10"
	})
	for i := range 8 {
		time.Sleep(45 * time.Second)
		if err := r.Control.Do("screendump", map[string]any{"filename": filepath.Join(shots, fmt.Sprintf("macos-%s-%d.png", version, i+1)), "format": "png"}, nil); err != nil {
			t.Error(err)
			break
		}
	}
	said, _ := os.ReadFile(filepath.Join(dir, "qemu.log"))
	t.Logf("%s", said)
	off()
}

func TestCopiesAWholeDisk(t *testing.T) {
	tools := Tools{Dir: os.Getenv("ANY_QEMU")}
	if _, err := tools.Program("qemu-img"); err != nil {
		t.Skip(err)
	}
	at := func(name string) string { return filepath.Join(t.TempDir(), name) }
	raw, iso, layered, base := at("a.IMG"), at("b.iso"), at("c.qcow2"), at("base.qcow2")
	_ = os.WriteFile(raw, make([]byte, 1<<20), 0o600)
	_ = os.WriteFile(iso, make([]byte, 1<<20), 0o600)
	for _, args := range [][]string{{"create", "-q", "-f", "qcow2", base, "1M"}, {"create", "-q", "-f", "qcow2", "-F", "qcow2", "-b", base, layered}} {
		if err := tools.Image(args...); err != nil {
			t.Fatal(err)
		}
	}
	for file, want := range map[string]string{raw: "raw", iso: "", layered: "qcow2", at("none"): ""} {
		if got := DiskKind(file); got != want {
			t.Errorf("%s is %q, not %q", file, got, want)
		}
	}
	to := at("disk.qcow2")
	if err := tools.CopyDisk("raw", raw, to, 1); err != nil || DiskKind(to) != "qcow2" {
		t.Error(err)
	}
	if err := tools.CopyDisk("qcow2", layered, at("x"), 1); err == nil {
		t.Error("took a disk that needs another file")
	}
}
