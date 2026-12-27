//go:build windows

package speed

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestRealWindows takes the whole way on a real start list, without a restart,
// and puts everything back. Only on a computer that is thrown away after.
func TestRealWindows(t *testing.T) {
	if os.Getenv("ANY_THROWAWAY") == "" {
		t.Skip("changes how this computer starts")
	}
	t.Log("a hypervisor is there already:", Present(), "started", Started())
	file := filepath.Join(t.TempDir(), "speed.json")
	list := func() string {
		out, err := Run("bcdedit", "/enum", "all", "/v")
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	before := list()
	for _, step := range []string{"prepare", "try", "keep"} {
		if err := Do(step, file, Run); err != nil {
			t.Fatal(step, ": ", err)
		}
		try, _ := Load(file)
		now := list()
		if step == "try" {
			t.Log(now)
			if !strings.Contains(now, "bootsequence") || strings.Count(now, try.Once) < 2 {
				t.Error("the next start is not the try")
			}
		}
		if step == "keep" && strings.Contains(now, "full speed once") {
			t.Error("the try is still there")
		}
	}
	t.Log("before:\n", before, "\nafter:\n", list())
}
