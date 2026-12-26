package computer

import (
	"syscall"
	"unsafe"
)

func number(name string) uint64 {
	s, err := syscall.Sysctl(name)
	if err != nil {
		return 0
	}
	// Sysctl cuts one zero byte off the end of a number, so put it back.
	b := make([]byte, 8)
	copy(b, s)
	return *(*uint64)(unsafe.Pointer(&b[0]))
}

func (c *Computer) fill(dir string) {
	c.Model, _ = syscall.Sysctl("hw.model")
	c.Chip, _ = syscall.Sysctl("machdep.cpu.brand_string")
	c.Memory = gb(number("hw.memsize"))
	var s syscall.Statfs_t
	if syscall.Statfs(dir, &s) == nil {
		c.Disk = gb(s.Bavail * uint64(s.Bsize))
	}
	c.Accel = "tcg"
	if number("kern.hv_support") == 1 {
		c.Accel = "hvf"
	}
}
