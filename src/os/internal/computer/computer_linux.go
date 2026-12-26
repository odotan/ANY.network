package computer

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"syscall"
)

func field(file, name string) string {
	f, err := os.Open(file)
	if err != nil {
		return ""
	}
	defer f.Close()
	for s := bufio.NewScanner(f); s.Scan(); {
		if k, v, ok := strings.Cut(s.Text(), ":"); ok && strings.TrimSpace(k) == name {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

func (c *Computer) fill(dir string) {
	model, _ := os.ReadFile("/sys/class/dmi/id/product_name")
	if c.Model = strings.TrimSpace(string(model)); c.Model == "" {
		c.Model = "PC"
	}
	c.Chip = field("/proc/cpuinfo", "model name")
	kb, _ := strconv.ParseUint(strings.TrimSuffix(field("/proc/meminfo", "MemTotal"), " kB"), 10, 64)
	c.Memory = gb(kb << 10)
	var s syscall.Statfs_t
	if syscall.Statfs(dir, &s) == nil {
		c.Disk = gb(s.Bavail * uint64(s.Bsize))
	}
	c.Accel = "tcg"
	if f, err := os.OpenFile("/dev/kvm", os.O_RDWR, 0); err == nil {
		f.Close()
		c.Accel = "kvm"
	}
}
