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
	has(t, a, "nvme,drive=disk", "e1000e", "tpm-crb", "base=localtime")
	if slices.ContainsFunc(a, func(s string) bool { return strings.HasPrefix(s, "virtio-blk") || strings.HasPrefix(s, "virtio-net") }) {
		t.Error("Windows can't start from a virtio disk without a driver")
	}
	p = plan("windows-arm", "arm64")
	p.TPM = "/s/tpm"
	a, _ = Args(p)
	has(t, a, "ramfb", "tpm-tis-device", "-machine virt")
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
	tools := Tools{}
	code, vars, err := tools.Firmware(g.Arch, g.Firmware)
	if err != nil {
		t.Skip(err)
	}
	dir, err := os.MkdirTemp("", "any-") // short, because a socket's address may be
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	p := plan(name, g.Arch)
	p.HostArch, p.HostOS, p.Accel, p.Memory, p.Secure, p.Clip = here.Arch, here.OS, accel, 1, g.Firmware == "secure", true
	p.Code, p.Vars, p.Disk = code, filepath.Join(dir, "vars"), filepath.Join(dir, "disk")
	p.Control, p.Screen = filepath.Join(dir, "c"), filepath.Join(dir, "s")
	if _, err := tools.Program("swtpm"); g.TPM && err == nil {
		p.TPM = filepath.Join(dir, "t")
	} else if g.TPM {
		t.Log("without its security chip: ", err)
	}
	if err := tools.Image("create", "-q", "-f", "qcow2", p.Disk, "1G"); err != nil {
		t.Fatal(err)
	}
	if err := tools.Image("convert", "-f", "raw", "-O", "qcow2", vars, p.Vars); err != nil {
		t.Fatal(err)
	}
	off := make(chan error, 1)
	r, err := Start(tools, p, dir, filepath.Join(dir, "tpm"), nil, func(e error) { off <- e })
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(time.Second) // long enough for its first steps on the chip
	var s struct{ Status string }
	if err := r.Control.Do("query-status", nil, &s); err != nil || s.Status != "running" {
		t.Error(s, err)
	}
	r.Off(time.Millisecond)
	if err := <-off; err != nil {
		t.Error(err)
	}
}
