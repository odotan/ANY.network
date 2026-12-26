package get

import (
	"context"
	"crypto/sha256"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"any.network/anyos/internal/catalog"
)

func TestPick(t *testing.T) {
	a, b := strings.Repeat("a", 64), strings.Repeat("b", 64)
	for list, want := range map[string]string{
		a + " *x-1.iso\n" + b + " *x-2.iso\n" + a + " *y.iso": "https://h.test/d/x-2.iso " + b,
		"# x\nSHA256 (x-3.iso) = " + a:                        "https://h.test/d/x-3.iso " + a,
		a + "  ../x-4.iso":                                    " ",
	} {
		f, _ := Pick(strings.NewReader(list), catalog.Source{Sums: "https://h.test/d/SUMS", Match: `^(\.\./)?x-\d\.iso$`})
		if got := f.URL + " " + f.Sum; got != want {
			t.Errorf("%q, not %q", got, want)
		}
	}
}

func TestFetchGoesOnAndChecks(t *testing.T) {
	body := strings.Repeat("0123456789", 5000)
	sum := fmt.Sprintf("%x", sha256.Sum256([]byte(body)))
	var ranges []string
	h := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/SUMS" {
			fmt.Fprintf(w, "%s  good.iso\n%s  bad.iso\n", sum, strings.Repeat("0", 64))
			return
		}
		ranges = append(ranges, r.Header.Get("Range"))
		http.ServeContent(w, r, "f", time.Time{}, strings.NewReader(body))
	}))
	defer h.Close()
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "good.iso.part"), []byte(body[:777]), 0o600)
	p, err := Fetch(context.Background(), catalog.Source{Sums: h.URL + "/SUMS", Match: "good"}, dir, func(int64, int64) {})
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(p); string(b) != body || len(ranges) != 1 || ranges[0] != "bytes=777-" {
		t.Error("it did not go on from where it stopped", ranges)
	}
	if _, err := Fetch(context.Background(), catalog.Source{Sums: h.URL + "/SUMS", Match: "bad"}, dir, func(int64, int64) {}); err == nil {
		t.Error("a file that does not match was kept")
	}
	if m, _ := filepath.Glob(filepath.Join(dir, "bad*")); len(m) > 0 {
		t.Error("left behind:", m)
	}
}
