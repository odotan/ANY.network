// Package once lets the app run one time on a computer: opened again, it shows
// the one that is running.
package once

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func file(dir string) string { return filepath.Join(dir, "running") }

// Running gives the address of the app that runs already, or "".
func Running(dir string) string {
	b, err := os.ReadFile(file(dir))
	if err != nil {
		return ""
	}
	address := string(b)
	if !strings.HasPrefix(address, "http://127.0.0.1:") {
		return ""
	}
	c := http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	r, err := c.Get(address)
	if err != nil {
		return ""
	}
	r.Body.Close()
	if r.StatusCode != http.StatusSeeOther { // it doesn't know our key, so it is something else
		return ""
	}
	return address
}

// Keep writes down where the app is. Only this person can read it, since the address holds the key.
func Keep(dir, address string) error { return os.WriteFile(file(dir), []byte(address), 0o600) }

func Forget(dir string) { _ = os.Remove(file(dir)) }
