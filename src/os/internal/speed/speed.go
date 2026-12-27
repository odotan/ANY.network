// Package speed turns on Windows's own way of reaching the chip, the Windows
// Hypervisor Platform. On a computer where Windows might not start with it, it
// is tried for one start only: Windows's start list gets a second entry that is
// used once, so a computer that hangs is back to normal after it is turned off
// and on again.
package speed

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"time"
)

// What the page shows.
const (
	Off     = "off"     // not turned on
	Restart = "restart" // waits for a restart
	Ready   = "ready"   // can be tried now
	Works   = "works"   // the try went well: keep it?
	Back    = "back"    // Windows went back to normal by itself
)

// A Try is what is remembered between the starts of Windows.
type Try struct {
	Step string    `json:"step"` // prepared or trying
	Was  string    `json:"was"`  // Windows's own entry in its start list
	Once string    `json:"once"` // the entry that is used once
	At   time.Time `json:"at"`
}

var guid = regexp.MustCompile(`\{[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\}`)

// Load reads the try, and gives nil when there is none.
func Load(file string) (*Try, error) {
	b, err := os.ReadFile(file)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	t := &Try{}
	if err := json.Unmarshal(b, t); err != nil {
		return nil, err
	}
	// These become arguments of a command that runs as the administrator.
	if guid.FindString(t.Was) != t.Was || guid.FindString(t.Once) != t.Once || t.Was == "" {
		return nil, errors.New("the notes about full speed are damaged")
	}
	return t, nil
}

func (t *Try) save(file string) error {
	b, err := json.Marshal(t)
	if err != nil {
		return err
	}
	return os.WriteFile(file, b, 0o600)
}

// State says where the try stands. started is when Windows started, and full is
// whether the chip can be reached now.
func State(t *Try, started time.Time, full bool) string {
	switch {
	case t == nil && full:
		return ""
	case t == nil:
		return Off
	case !started.After(t.At):
		return Restart
	case t.Step == "prepared" && !full:
		return Ready
	case full:
		return Works
	}
	return Back
}

// A Shell runs one command and gives back what it says.
type Shell func(name string, args ...string) (string, error)

var enable = []string{"/online", "/enable-feature", "/featurename:HypervisorPlatform", "/all", "/norestart", "/quiet"}

// Do takes one step. It needs the administrator's rights.
//
//	on       turns it on for good, where nothing can go wrong
//	prepare  puts it in place, but keeps it off
//	try      turns it on for the next start only
//	keep     turns it on for good after a try
//	undo     takes the try away
func Do(step, file string, run Shell) error {
	t, err := Load(file)
	if err != nil {
		return err
	}
	boot := func(args ...string) (string, error) { return run("bcdedit", args...) }
	set := func(entry, how string) error {
		_, err := boot("/set", entry, "hypervisorlaunchtype", how)
		return err
	}
	if t == nil && step != "on" && step != "prepare" {
		return fmt.Errorf("there is no try to %s", step)
	}
	switch step {
	case "on":
		_, err = run("dism", enable...)
		return err
	case "prepare":
		out, err := boot("/enum", "{current}", "/v")
		if err != nil {
			return err
		}
		t = &Try{Step: "prepared", Was: guid.FindString(out)}
		if t.Was == "" {
			return errors.New("Windows's own entry was not found")
		}
		// First off, and only then in place, so that no start is a surprise.
		if err := set(t.Was, "off"); err != nil {
			return err
		}
		if _, err := run("dism", enable...); err != nil {
			return errors.Join(err, set(t.Was, "auto"))
		}
		t.At = time.Now()
		return t.save(file)
	case "try":
		if t.Once == "" {
			out, err := boot("/copy", t.Was, "/d", "ANY OS, full speed once")
			if err != nil {
				return err
			}
			if t.Once = guid.FindString(out); t.Once == "" {
				return errors.New("Windows did not add the entry")
			}
			if err := t.save(file); err != nil {
				return err
			}
		}
		if err := set(t.Once, "auto"); err != nil {
			return err
		}
		if _, err := boot("/displayorder", t.Once, "/remove"); err != nil { // no menu at each start
			return err
		}
		if _, err := boot("/bootsequence", t.Once); err != nil {
			return err
		}
		t.Step, t.At = "trying", time.Now()
		return t.save(file)
	case "keep":
		if err := set(t.Was, "auto"); err != nil {
			return err
		}
	case "undo": // its own entry stays off, as the last start showed that it has to
	default:
		return fmt.Errorf("there is no step %q", step)
	}
	if t.Once != "" {
		if _, err := boot("/delete", t.Once); err != nil {
			return err
		}
	}
	return os.Remove(file)
}
