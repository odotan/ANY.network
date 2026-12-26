package computer

import (
	"os"
	"strings"
	"syscall"
	"unsafe"
)

var (
	kernel = syscall.NewLazyDLL("kernel32.dll")
	whp    = syscall.NewLazyDLL("WinHvPlatform.dll")
)

func (c *Computer) fill(dir string) {
	c.Model, _ = os.Hostname()
	c.Chip = strings.TrimSpace(chipName())
	mem := struct {
		length, load                                             uint32
		total, free, pageTotal, pageFree, vTotal, vFree, vExtend uint64
	}{}
	mem.length = uint32(unsafe.Sizeof(mem))
	if ok, _, _ := kernel.NewProc("GlobalMemoryStatusEx").Call(uintptr(unsafe.Pointer(&mem))); ok != 0 {
		c.Memory = gb(mem.total)
	}
	var free uint64
	if p, err := syscall.UTF16PtrFromString(dir); err == nil {
		kernel.NewProc("GetDiskFreeSpaceExW").Call(uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(&free)), 0, 0)
		c.Disk = gb(free)
	}
	c.Accel = "tcg"
	if whp.Load() == nil {
		var present, written uint32 // capability 0: is a hypervisor present?
		if r, _, _ := whp.NewProc("WHvGetCapability").Call(0, uintptr(unsafe.Pointer(&present)), 4, uintptr(unsafe.Pointer(&written))); r == 0 && present != 0 {
			c.Accel = "whpx"
		}
	}
}

func chipName() string {
	var key syscall.Handle
	path, _ := syscall.UTF16PtrFromString(`HARDWARE\DESCRIPTION\System\CentralProcessor\0`)
	if syscall.RegOpenKeyEx(syscall.HKEY_LOCAL_MACHINE, path, 0, syscall.KEY_READ, &key) != nil {
		return ""
	}
	defer syscall.RegCloseKey(key)
	name, _ := syscall.UTF16PtrFromString("ProcessorNameString")
	var buf [128]uint16
	n, kind := uint32(len(buf)*2), uint32(0)
	if syscall.RegQueryValueEx(key, name, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &n) != nil {
		return ""
	}
	return syscall.UTF16ToString(buf[:])
}
