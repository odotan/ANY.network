package get

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"any.network/anyos/internal/catalog"
)

func TestFromApple(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	appleWas, recoveryWas := appleKey, recovery
	defer func() { appleKey, recovery = appleWas, recoveryWas }()
	appleKey = fmt.Sprintf("%X", key.N)

	body := []byte(strings.Repeat("macOS", 9000))
	list := []byte("CNKL\x24\x00\x00\x00\x01\x01\x01\x00")
	for _, n := range []uint64{2, 36, 36 + 72} {
		list = binary.LittleEndian.AppendUint64(list, n)
	}
	for _, p := range [][]byte{body[:30000], body[30000:]} {
		sum := sha256.Sum256(p)
		list = append(binary.LittleEndian.AppendUint32(list, uint32(len(p))), sum[:]...)
	}
	sum := sha256.Sum256(list)
	signature, _ := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, sum[:])
	slices.Reverse(signature)
	list = append(list, signature...)

	var h *httptest.Server
	h = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie := r.Header.Get("Cookie")
		switch r.URL.Path {
		case "/":
			http.SetCookie(w, &http.Cookie{Name: "session", Value: "1~A"})
		case "/InstallationPayload/RecoveryImage":
			ask, _ := io.ReadAll(r.Body)
			if cookie != "session=1~A" || !strings.Contains(string(ask), "\nsn=000\nbid=Mac-X\n") || !strings.HasSuffix(string(ask), "\nos=latest") {
				t.Errorf("asked %q with %q", ask, cookie)
			}
			fmt.Fprintf(w, "AP: 012-3\nAU: %s/x/BaseSystem.dmg\nAT: one\nCU: %s/list\nCT: two\n", h.URL, h.URL)
		case "/list":
			if cookie != "AssetToken=two" {
				t.Error(cookie)
			}
			_, _ = w.Write(list)
		case "/x/BaseSystem.dmg":
			if cookie != "AssetToken=one" {
				t.Error(cookie)
			}
			http.ServeContent(w, r, "f", time.Time{}, bytes.NewReader(body))
		}
	}))
	defer h.Close()
	recovery = h.URL
	src := catalog.Source{Board: "Mac-X", Serial: "000", OS: "latest"}
	dir := t.TempDir()
	_ = os.WriteFile(dir+"/012-3-BaseSystem.dmg.part", body[:31000], 0o600)
	p, err := Fetch(context.Background(), src, dir, func(int64, int64) {})
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(p); !bytes.Equal(b, body) || !strings.HasSuffix(p, "012-3-BaseSystem.dmg") {
		t.Error("not the same file", p)
	}

	good := body
	for name, bad := range map[string][]byte{"changed": append([]byte("X"), good[1:]...), "short": good[:44000], "long": append(slices.Clone(good), 1)} {
		body = bad
		if _, err := Fetch(context.Background(), src, t.TempDir(), func(int64, int64) {}); err == nil {
			t.Error("kept a file that is", name)
		}
	}
	list[50] ^= 1
	if _, err := Fetch(context.Background(), src, t.TempDir(), func(int64, int64) {}); err == nil || !strings.Contains(err.Error(), "signature") {
		t.Error("took a list that isn't signed:", err)
	}
}

// Asks Apple's own server, where a test may: ANY_REAL=1.
func TestAppleAnswers(t *testing.T) {
	if os.Getenv("ANY_REAL") == "" {
		t.Skip("only when asked for")
	}
	_, all, err := catalog.Load(os.DirFS("../../web"))
	if err != nil {
		t.Fatal(err)
	}
	for v, on := range all {
		if on["x86_64"].Board == "" {
			continue
		}
		f, err := apple(context.Background(), on["x86_64"])
		if err != nil {
			t.Error(v, err)
			continue
		}
		size := int64(0)
		for _, p := range f.check.(*pieces).list {
			size += int64(p.size)
		}
		t.Logf("macOS %s: %s, %d MB", v, f.Name, size>>20)
	}
}
