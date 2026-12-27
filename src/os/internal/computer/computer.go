// Package computer finds out what this computer is and whether it can run
// other systems at full speed.
package computer

import "runtime"

type Computer struct {
	Kind   string `json:"kind"` // pc, pc-arm, mac-intel or mac-apple, as in the catalog
	Model  string `json:"model"`
	Chip   string `json:"chip"`
	Memory int    `json:"memory"` // GB
	Cores  int    `json:"cores"`
	Disk   int    `json:"disk"` // GB free
	OS     string `json:"os"`
	Arch   string `json:"arch"`
	// Accel is how QEMU reaches the chip: whpx, hvf, kvm, or tcg when it can't.
	Accel string `json:"accel"`
	// OffForMoments: here QEMU can't save a system while it is on (Windows on ARM).
	OffForMoments bool `json:"offForMoments"`
	// Speed is where turning on full speed stands on Windows, as package speed has
	// it. Careful means that it is tried for one start first.
	Speed   string `json:"speed,omitempty"`
	Careful bool   `json:"careful,omitempty"`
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
	case goarch == "arm64":
		return "pc-arm"
	}
	return "pc"
}

// Look describes this computer. dir is where the systems are kept.
func Look(dir string) Computer {
	c := Computer{Kind: Kind(runtime.GOOS, runtime.GOARCH), OS: runtime.GOOS, Arch: Arch(), Cores: runtime.NumCPU()}
	c.fill(dir)
	c.OffForMoments = c.Accel == "whpx" && c.Arch == "arm64"
	return c
}

func gb(bytes uint64) int { return int((bytes + 1<<29) >> 30) }
