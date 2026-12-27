// Package habits holds what the app does by itself: open when the computer
// starts, and pause the systems before the battery runs out.
package habits

import (
	"encoding/json"
	"os"
	"path/filepath"
)

type Habits struct {
	Battery bool `json:"battery"` // pause them when the battery is low
	Login   bool `json:"login"`   // open the app when the computer starts
}

const Low = 10 // percent

func Load(dir string) Habits {
	h := Habits{Battery: true}
	if b, err := os.ReadFile(filepath.Join(dir, "habits.json")); err == nil {
		_ = json.Unmarshal(b, &h)
	}
	return h
}

// Save keeps them, and tells the computer whether to open the app.
func (h Habits) Save(dir string) error {
	me, err := os.Executable()
	if err != nil {
		return err
	}
	if err := atLogin(me, h.Login); err != nil {
		return err
	}
	b, _ := json.Marshal(h)
	return os.WriteFile(filepath.Join(dir, "habits.json"), b, 0o600)
}

// put writes a small file that the computer reads when it starts, or takes it away.
func put(file, text string, on bool) error {
	if !on {
		if err := os.Remove(file); err != nil && !os.IsNotExist(err) {
			return err
		}
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
		return err
	}
	return os.WriteFile(file, []byte(text), 0o644)
}
