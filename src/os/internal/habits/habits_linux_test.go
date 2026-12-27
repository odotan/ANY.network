package habits

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBattery(t *testing.T) {
	dir := t.TempDir()
	for name, files := range map[string]map[string]string{
		"AC":    {"type": "Mains"},
		"BAT0":  {"type": "Battery", "capacity": "7\n", "status": "Discharging"},
		"A-hid": {"type": "Battery", "scope": "Device", "capacity": "50", "status": "Discharging"},
	} {
		_ = os.MkdirAll(filepath.Join(dir, name), 0o700)
		for f, v := range files {
			_ = os.WriteFile(filepath.Join(dir, name, f), []byte(v), 0o600)
		}
	}
	if full, inUse := battery(dir); full != 7 || !inUse {
		t.Error(full, inUse)
	}
}
