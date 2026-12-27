package server

import (
	"encoding/json"
	"io"
	"net/http"
	"os/exec"
	"runtime"
	"time"

	"any.network/anyos/internal/habits"
	"any.network/anyos/internal/qemu"
)

const lowBattery = "The battery is low"

func (s *Server) setHabits(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	h := s.habits
	s.mu.Unlock()
	err := json.NewDecoder(io.LimitReader(r.Body, 1<<10)).Decode(&h) // what isn't named stays as it was
	if err == nil {
		err = h.Save(s.Store.Root)
	}
	if err != nil {
		refuse(w, err)
		return
	}
	s.with(func() { s.habits = h })
	w.WriteHeader(http.StatusNoContent)
}

func refuse(w http.ResponseWriter, err error) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusConflict)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
}

// showFiles opens the folder with the systems in the computer's own files app.
func (s *Server) showFiles(w http.ResponseWriter, _ *http.Request) {
	program := map[string]string{"darwin": "open", "windows": "explorer"}[runtime.GOOS]
	if program == "" {
		program = "xdg-open"
	}
	if err := exec.Command(program, s.Store.Root).Start(); err != nil {
		refuse(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// watchBattery pauses the systems once when the battery gets low. Whoever
// goes on after that is left alone until it was charged again.
func (s *Server) watchBattery(battery func() (int, bool), every time.Duration, done <-chan struct{}) {
	told := false
	for {
		select {
		case <-done:
			return
		case <-time.After(every):
		}
		full, inUse := battery()
		if !inUse || full > habits.Low {
			told = false
			continue
		}
		s.mu.Lock()
		on := map[*live]*qemu.Run{}
		for _, m := range s.systems {
			if s.habits.Battery && !told && m.State == On && m.run != nil {
				on[m] = m.run
			}
		}
		s.mu.Unlock()
		told = true
		for m, run := range on {
			if run.Control.Do("stop", nil, nil) == nil {
				s.with(func() { m.Step = lowBattery })
			}
		}
	}
}
