// Package computer finds out what this computer is and whether it can run
// other systems at full speed.
package computer

import "runtime"

type Computer struct {
	Kind   string `json:"kind"` // pc, mac-intel or mac-apple, as in the catalog
	Model  string `json:"model"`
	Chip   string `json:"chip"`
	Memory int    `json:"memory"` // GB
	Cores  int    `json:"cores"`
	Disk   int    `json:"disk"` // GB free
	OS     string `json:"os"`
	Arch   string `json:"arch"`
	// Accel is how QEMU reaches the chip: whpx, hvf, kvm, or tcg when it can't.
	Accel string `json:"accel"`
}

func Arch() string {
	if runtime.GOARCH == "arm64" {
		return "arm64"
	}
	return "x86_64"
}

func Kind(goos, goarch string) string {
	switch {
	case goos == "darwin" && goarch == "arm64":
		return "mac-apple"
	case goos == "darwin":
		return "mac-intel"
	}
	return "pc"
}

// Look describes this computer. dir is where the systems are kept.
func Look(dir string) Computer {
	c := Computer{Kind: Kind(runtime.GOOS, runtime.GOARCH), OS: runtime.GOOS, Arch: Arch(), Cores: runtime.NumCPU()}
	c.fill(dir)
	return c
}

func gb(bytes uint64) int { return int((bytes + 1<<29) >> 30) }
