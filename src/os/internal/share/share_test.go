package share

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestOneFolderAndNothingElse(t *testing.T) {
	top := t.TempDir()
	f := &Folder{Dir: filepath.Join(top, "shared"), Key: "secret"}
	if err := f.Open(0); err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	_ = os.WriteFile(filepath.Join(top, "private.txt"), []byte("private"), 0o600)
	if runtime.GOOS != "windows" {
		_ = os.Symlink(top, filepath.Join(f.Dir, "out"))
	}
	base := strings.Replace(f.Address(), Inside, "127.0.0.1", 1)
	ask := func(method, at, body string, header ...string) (int, string) {
		r, _ := http.NewRequest(method, at, strings.NewReader(body))
		for i := 0; i+1 < len(header); i += 2 {
			r.Header.Set(header[i], header[i+1])
		}
		if len(header) > 0 && header[0] == "Host" {
			r.Host = header[1]
		}
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return res.StatusCode, string(b)
	}
	for _, x := range []struct {
		method, at, body string
		header           []string
		code             int
		says             string
	}{
		{"PUT", base + "a%20b.txt", "hello", nil, 201, ""},
		{"GET", base + "a%20b.txt", "", nil, 200, "hello"},
		{"GET", base, "", nil, 200, `<a href="./a%20b.txt">a b.txt</a><span>5 bytes`},
		{"MKCOL", base + "new", "", nil, 201, ""},
		{"PUT", base + "new/c", "x", nil, 201, ""},
		{"PROPFIND", base, "", []string{"Depth", "1"}, 207, "<D:href>/secret/new/</D:href>"},
		{"MOVE", base + "new/c", "", []string{"Destination", base + "d"}, 201, ""},
		{"DELETE", base + "new", "", nil, 204, ""},
		{"OPTIONS", strings.Replace(base, "secret/", "", 1), "", nil, 200, ""},
		{"GET", strings.Replace(base, "secret", "guess", 1), "", nil, 404, ""},
		{"PUT", base + "e", "x", []string{"Origin", "http://elsewhere.test"}, 403, ""},
		{"GET", base, "", []string{"Host", "elsewhere.test:80"}, 403, ""},
	} {
		if code, says := ask(x.method, x.at, x.body, x.header...); code != x.code || !strings.Contains(says, x.says) {
			t.Errorf("%s %s: %d, not %d: %s", x.method, x.at, code, x.code, says)
		}
	}
	for _, at := range []string{"out/private.txt", "..%2fprivate.txt", "%2e%2e/private.txt", "out/"} {
		if _, says := ask("GET", base+at, ""); strings.Contains(says, "private</") || says == "private" || strings.Contains(says, "private.txt") {
			t.Errorf("%s came out of the folder: %s", at, says)
		}
	}
	if code, _ := ask("PUT", base+"out/new.txt", "x"); runtime.GOOS != "windows" && (code < 400 || exists(filepath.Join(top, "new.txt"))) {
		t.Error("something was written outside the folder", code)
	}
}

func exists(p string) bool { _, err := os.Stat(p); return err == nil }
