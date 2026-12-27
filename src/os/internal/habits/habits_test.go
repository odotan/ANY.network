package habits

import (
	"os"
	"testing"
)

func TestKeepsThem(t *testing.T) {
	dir := t.TempDir()
	if h := Load(dir); !h.Battery || h.Login {
		t.Error("to start with: ", h)
	}
	if os.Getenv("ANY_THROWAWAY") == "" && os.Getenv("CI") == "" {
		t.Setenv("HOME", dir)
		t.Setenv("XDG_CONFIG_HOME", dir)
	}
	for _, h := range []Habits{{false, true}, {true, false}} {
		if err := h.Save(dir); err != nil {
			t.Fatal(err)
		}
		if got := Load(dir); got != h {
			t.Error(got, h)
		}
	}
	if full, _ := Battery(); full < 0 || full > 100 {
		t.Error(full)
	}
}
