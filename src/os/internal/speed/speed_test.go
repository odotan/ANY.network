package speed

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const was, once = "{11111111-aaaa-bbbb-cccc-000000000001}", "{22222222-aaaa-bbbb-cccc-000000000002}"

// A pretend Windows, with its start list.
type windows struct {
	launch map[string]string
	next   string
	fail   string
	said   []string
}

func (w *windows) run(name string, a ...string) (string, error) {
	line := name + " " + strings.Join(a, " ")
	w.said = append(w.said, line)
	if w.fail != "" && strings.HasPrefix(line, w.fail) {
		return "", errors.New("no")
	}
	switch a[0] {
	case "/enum":
		return "Windows Boot Loader\r\n-------\r\nidentifier   " + was + "\r\nrecoverysequence " + once + "\r\n", nil
	case "/copy":
		w.launch[once] = w.launch[a[1]]
		return "The entry was successfully copied to " + once + ".", nil
	case "/set":
		w.launch[a[1]] = a[3]
	case "/bootsequence":
		w.next = a[1]
	case "/delete":
		delete(w.launch, a[1])
	}
	return "", nil
}

func TestATryIsForOneStart(t *testing.T) {
	file := filepath.Join(t.TempDir(), "speed.json")
	w := &windows{launch: map[string]string{}}
	do := func(step string) {
		t.Helper()
		if err := Do(step, file, w.run); err != nil {
			t.Fatal(step, err)
		}
	}
	state := func(started time.Time, full bool, want string) {
		t.Helper()
		try, err := Load(file)
		if err != nil {
			t.Fatal(err)
		}
		if got := State(try, started, full); got != want {
			t.Errorf("%q, not %q", got, want)
		}
	}
	before, after := time.Now().Add(-time.Hour), time.Now().Add(time.Hour)
	state(before, false, Off)
	do("prepare")
	if w.launch[was] != "off" || !strings.HasPrefix(w.said[1], "bcdedit /set") || !strings.HasPrefix(w.said[2], "dism") {
		t.Error("it has to be off before it is there", w.said)
	}
	state(before, false, Restart)
	state(after, false, Ready)
	do("try")
	if w.next != once || w.launch[was] != "off" || w.launch[once] != "auto" {
		t.Error("only the next start may have it", w)
	}
	state(before, false, Restart)
	state(after, true, Works)
	state(after, false, Back)
	do("undo")
	if _, there := w.launch[once]; there || w.launch[was] != "off" {
		t.Error("undo left something", w.launch)
	}
	state(after, false, Off)
	do("prepare")
	do("try")
	do("keep")
	if _, there := w.launch[once]; there || w.launch[was] != "auto" {
		t.Error("keep", w.launch)
	}
	state(after, true, "")
}

func TestTrySafely(t *testing.T) {
	file := filepath.Join(t.TempDir(), "speed.json")
	w := &windows{launch: map[string]string{}, fail: "dism"}
	if Do("prepare", file, w.run) == nil || w.launch[was] != "auto" {
		t.Error("when it can't be put in place, everything is as before", w.launch)
	}
	if Do("try", file, w.run) == nil {
		t.Error("a try without being prepared")
	}
	for _, bad := range []string{`{"was":"{current} & del"}`, `{"was":"` + was + `","once":"x"}`, `{}`} {
		_ = os.WriteFile(file, []byte(bad), 0o600)
		if Do("keep", file, w.run) == nil {
			t.Error("took", bad)
		}
	}
}
