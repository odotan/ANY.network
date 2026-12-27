package apple

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestMoments(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("no cp")
	}
	d := Disks{t.TempDir()}
	at := filepath.Join(d.Dir, "disk.img")
	write := func(s string) { _ = os.WriteFile(at, []byte(s), 0o600) }
	_ = os.WriteFile(filepath.Join(d.Dir, "start.img"), []byte("start"), 0o600)
	_ = os.WriteFile(filepath.Join(d.Dir, "mine.txt"), []byte("the person's own"), 0o600)
	write("before")
	if err := d.Keep("one"); err != nil {
		t.Fatal(err)
	}
	write("after")
	if err := d.Back("one"); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(at); string(b) != "before" {
		t.Errorf("%s", b)
	}
	if err := d.Back("two"); err == nil {
		t.Error("went back to a moment that isn't there")
	}
	if err := d.Remove(); err != nil {
		t.Error(err)
	}
	if left, _ := os.ReadDir(d.Dir); len(left) != 1 || left[0].Name() != "mine.txt" {
		t.Error(left)
	}
}

// TestAppleChip asks the real program what this Mac can do: ANY_QEMU names its folder.
func TestAppleChip(t *testing.T) {
	p := Program(filepath.Join(os.Getenv("ANY_QEMU"), "any-mac"))
	if _, err := os.Stat(string(p)); err != nil {
		t.Skip("no any-mac here")
	}
	address, err := p.Latest(context.Background())
	if err != nil {
		t.Error(err)
	}
	t.Log("able:", p.Able(), "newest:", address)
	if err := p.Install(context.Background(), "/none.ipsw", t.TempDir(), 40, func(float64) {}); err == nil || strings.TrimSpace(err.Error()) == "" {
		t.Error("it did not say what is wrong:", err)
	}
}
