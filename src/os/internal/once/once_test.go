package once

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRunning(t *testing.T) {
	dir := t.TempDir()
	if Running(dir) != "" {
		t.Error("nothing runs yet")
	}
	h := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("key") == "right" {
			http.Redirect(w, r, "/", http.StatusSeeOther)
		}
	}))
	for _, x := range []struct {
		address string
		runs    bool
	}{{h.URL + "/?key=right", true}, {h.URL + "/?key=old", false}, {"http://example.com/?key=right", false}} {
		if err := Keep(dir, x.address); err != nil {
			t.Fatal(err)
		}
		if (Running(dir) == x.address) != x.runs {
			t.Error(x)
		}
	}
	h.Close()
	_ = Keep(dir, h.URL+"/?key=right")
	if Running(dir) != "" {
		t.Error("it is gone")
	}
	Forget(dir)
}
