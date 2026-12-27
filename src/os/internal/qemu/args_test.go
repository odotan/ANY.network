package qemu

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/computer"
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
	r, err = Start(tools, p, dir, nil, func(e error) { ended <- e })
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
	var moment any
	if err := r.Control.Do("human-monitor-command", map[string]any{"command-line": "savevm any"}, &moment); err != nil || moment != "" {
		t.Error("a moment while it is on: ", moment, err)
	}
	if err := r.Control.Do("human-monitor-command", map[string]any{"command-line": "loadvm any"}, &moment); err != nil || moment != "" {
		t.Error("back to the moment: ", moment, err)
	}
	off()
}
