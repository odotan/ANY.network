package server

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"any.network/anyos/internal/habits"
	"any.network/anyos/internal/store"
)

func TestSetHabitsKeepsTheRest(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	s := &Server{Store: store.Store{Root: t.TempDir()}, habits: habits.Habits{Battery: true}}
	w := httptest.NewRecorder()
	s.setHabits(w, httptest.NewRequest("POST", "/", strings.NewReader(`{"login":false}`)))
	if w.Code != 204 || !s.habits.Battery || !habits.Load(s.Store.Root).Battery {
		t.Error(w.Code, w.Body, s.habits)
	}
}

func TestBatteryWatchEnds(t *testing.T) {
	s, done, ended := &Server{}, make(chan struct{}), make(chan struct{})
	asked := 0
	go func() {
		s.watchBattery(func() (int, bool) { asked++; return 5, true }, time.Millisecond, done)
		close(ended)
	}()
	time.Sleep(20 * time.Millisecond)
	close(done)
	<-ended
	if asked == 0 {
		t.Error("it never looked")
	}
}
