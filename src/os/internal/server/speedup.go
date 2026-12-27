package server

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"path/filepath"
	"runtime"

	"any.network/anyos/internal/speed"
)

func (s *Server) speedFile() string { return filepath.Join(s.Store.Root, "speed.json") }

// lookAtSpeed says where turning on full speed stands. On ARM computers it once
// kept Windows from starting, so there it is tried for one start first, unless
// Windows runs on a hypervisor already.
func (s *Server) lookAtSpeed() {
	if runtime.GOOS != "windows" {
		return
	}
	t, _ := speed.Load(s.speedFile())
	s.Computer.Speed = speed.State(t, speed.Started(), s.Computer.Accel == "whpx")
	s.Computer.Careful = t != nil || s.Computer.Speed == speed.Off && s.Computer.Arch == "arm64" && !speed.Present()
}

// speedUp takes one step towards full speed. Windows asks the person first.
func (s *Server) speedUp(w http.ResponseWriter, r *http.Request) {
	var q struct{ Step string }
	err := json.NewDecoder(io.LimitReader(r.Body, 1<<10)).Decode(&q)
	switch {
	case err != nil:
	case q.Step == "restart":
		err = speed.StartAgain()
	case q.Step == "on" && s.Computer.Careful:
		err = errors.New("on this computer it is tried for one start first")
	case q.Step == "on" || q.Step == "prepare" || q.Step == "try" || q.Step == "keep" || q.Step == "undo":
		err = speed.Ask(q.Step, s.speedFile())
	default:
		err = errors.New("there is no such step")
	}
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusConflict)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}
	s.with(func() {
		s.lookAtSpeed()
		if q.Step == "on" {
			s.Computer.Speed = speed.Restart
		}
	})
	w.WriteHeader(http.StatusNoContent)
}
