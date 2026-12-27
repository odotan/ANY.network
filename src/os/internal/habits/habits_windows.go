package habits

import (
	"fmt"
	"os/exec"
	"strings"
	"syscall"
	"unsafe"

	"any.network/anyos/internal/quiet"
)

const run = `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`

func atLogin(me string, on bool) error {
	if !on {
		if quiet.It(exec.Command("reg", "query", run, "/v", "ANY OS")).Run() != nil {
			return nil // it isn't there
		}
		return reg("delete", run, "/v", "ANY OS", "/f")
	}
	return reg("add", run, "/v", "ANY OS", "/t", "REG_SZ", "/d", `"`+me+`"`, "/f")
}

func reg(args ...string) error {
	if out, err := quiet.It(exec.Command("reg", args...)).CombinedOutput(); err != nil {
		return fmt.Errorf("Windows said: %s", strings.TrimSpace(string(out)))
	}
	return nil
}

// Battery is how full it is, in percent, and whether the computer runs on it.
func Battery() (full int, inUse bool) {
	var s struct {
		Line, Flag, Percent, Saver byte
		Life, FullLife             uint32
	}
	ok, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetSystemPowerStatus").Call(uintptr(unsafe.Pointer(&s)))
	if ok == 0 || s.Percent > 100 { // 255 is how Windows says that there is none
		return 100, false
	}
	return int(s.Percent), s.Line == 0
}
