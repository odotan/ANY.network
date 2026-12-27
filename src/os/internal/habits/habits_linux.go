package habits

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func atLogin(me string, on bool) error {
	dir, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	quoted := `"` + strings.NewReplacer(`\`, `\\\\`, `"`, `\\"`, "`", "\\\\`", "$", `\\$`, "%", "%%").Replace(me) + `"`
	return put(filepath.Join(dir, "autostart", "any-os.desktop"), "[Desktop Entry]\nType=Application\nName=ANY OS\nExec="+quoted+"\n", on)
}

// Battery is how full it is, in percent, and whether the computer runs on it.
func Battery() (full int, inUse bool) { return battery("/sys/class/power_supply") }

func battery(dir string) (full int, inUse bool) {
	read := func(at, name string) string {
		b, _ := os.ReadFile(filepath.Join(at, name))
		return strings.TrimSpace(string(b))
	}
	all, _ := filepath.Glob(filepath.Join(dir, "*"))
	for _, at := range all {
		if read(at, "type") != "Battery" || read(at, "scope") == "Device" { // a mouse has one too
			continue
		}
		if n, err := strconv.Atoi(read(at, "capacity")); err == nil {
			return n, read(at, "status") == "Discharging"
		}
	}
	return 100, false
}
