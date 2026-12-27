// Package server is what the screens talk to. It answers only this computer,
// and only the page that the app itself opened.
package server

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"any.network/anyos/internal/apple"
	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/computer"
	"any.network/anyos/internal/get"
	"any.network/anyos/internal/habits"
	"any.network/anyos/internal/qemu"
	"any.network/anyos/internal/share"
	"any.network/anyos/internal/store"
	"any.network/anyos/internal/ws"
)

const (
	Ready  = "ready"
	Making = "making"
	On     = "on"
	Paused = "paused"
)

// live is a system as it is right now. Only machine is kept on disk.
type live struct {
	*store.Machine
	State string  `json:"state"`
	Done  float64 `json:"done"`
	Step  string  `json:"step"`
	Error string  `json:"error,omitempty"`
	run   *qemu.Run
	stop  context.CancelFunc
}

type Server struct {
	Catalog  catalog.Catalog
	Sources  map[string]map[string]catalog.Source
	Computer computer.Computer
	Store    store.Store
	Tools    qemu.Tools
	Files    fs.FS
	Quit     func() // ends the app
	Folder   string // the folder that systems may share, or "" for the usual one

	mu      sync.Mutex
	systems map[string]*live
	hear    map[chan struct{}]bool
	key     string
	sockets string
	host    string
	shared  *share.Folder
	habits  habits.Habits
	closed  chan struct{}

	appleOnce sync.Once
	appleIs   apple.Program
}

func token() string { b := make([]byte, 24); _, _ = rand.Read(b); return hex.EncodeToString(b) }

// Listen opens a port on this computer only and gives back the address of the page.
func (s *Server) Listen() (net.Listener, string, error) {
	s.key, s.systems, s.hear = token(), map[string]*live{}, map[chan struct{}]bool{}
	for _, x := range s.Catalog.Systems {
		m, err := s.Store.Load(x.ID)
		if err != nil {
			return nil, "", err
		}
		if m != nil {
			s.systems[x.ID] = &live{Machine: m, State: Ready}
		}
	}
	dir, err := os.MkdirTemp("", "any-") // short, because a socket's address may be
	if err != nil {
		return nil, "", err
	}
	s.sockets = dir
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, "", err
	}
	s.host = l.Addr().String()
	s.lookAtSpeed()
	s.habits, s.closed = habits.Load(s.Store.Root), make(chan struct{})
	go s.watchBattery(habits.Battery, time.Minute, s.closed)
	if err := s.lookAtFolder(); err != nil {
		return nil, "", err
	}
	return l, "http://" + s.host + "/?key=" + s.key, nil
}

func (s *Server) Handler() http.Handler {
	api, page := http.NewServeMux(), http.FileServerFS(s.Files)
	api.HandleFunc("GET /api/state", s.state)
	api.HandleFunc("GET /api/changes", s.changes)
	api.HandleFunc("GET /api/screen/{system}", s.screen)
	api.HandleFunc("POST /api/choose", s.choose)
	api.HandleFunc("POST /api/computer/speed-up", s.speedUp)
	api.HandleFunc("POST /api/computer/quit", s.quit)
	api.HandleFunc("POST /api/computer/habits", s.setHabits)
	api.HandleFunc("POST /api/computer/show-files", s.showFiles)
	api.HandleFunc("POST /api/{system}/{act}", s.act)
	api.Handle("/", page)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != s.host { // another name for this address is somebody's trick
			http.Error(w, "wrong address", http.StatusForbidden)
			return
		}
		if k := r.URL.Query().Get("key"); r.URL.Path == "/" && s.right(k) {
			http.SetCookie(w, &http.Cookie{Name: "any", Value: k, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return
		}
		c, err := r.Cookie("any")
		if err != nil || !s.right(c.Value) {
			http.Error(w, "Please open the app again.", http.StatusForbidden)
			return
		}
		if o := r.Header.Get("Origin"); o != "" && o != "http://"+s.host {
			http.Error(w, "wrong page", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://"+s.host+"; frame-ancestors 'none'")
		api.ServeHTTP(w, r)
	})
}

func (s *Server) right(k string) bool {
	return subtle.ConstantTimeCompare([]byte(k), []byte(s.key)) == 1
}

// tell lets every open page know that something changed.
func (s *Server) tell() {
	for c := range s.hear {
		select {
		case c <- struct{}{}:
		default:
		}
	}
}

func (s *Server) with(f func()) { s.mu.Lock(); f(); s.tell(); s.mu.Unlock() }

func (s *Server) snapshot() []byte {
	s.mu.Lock()
	defer s.mu.Unlock()
	all := map[string]any{"computer": s.Computer, "systems": s.systems, "able": s.able(), "habits": s.habits, "place": s.Store.Root}
	if s.shared != nil {
		all["folder"] = map[string]string{"name": filepath.Base(s.shared.Dir), "address": s.shared.Address()}
	}
	b, _ := json.Marshal(all)
	return b
}

func (s *Server) state(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(s.snapshot())
}

func (s *Server) changes(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	c := make(chan struct{}, 1)
	c <- struct{}{}
	s.mu.Lock()
	s.hear[c] = true
	s.mu.Unlock()
	defer func() { s.mu.Lock(); delete(s.hear, c); s.mu.Unlock() }()
	out := http.NewResponseController(w)
	for {
		select {
		case <-r.Context().Done():
			return
		case <-c:
			fmt.Fprintf(w, "data: %s\n\n", s.snapshot())
			_ = out.Flush()
			time.Sleep(80 * time.Millisecond) // many small steps become one
		}
	}
}

// screen shows a running system in a page.
func (s *Server) screen(w http.ResponseWriter, r *http.Request) {
	var run *qemu.Run
	for end := time.Now().Add(20 * time.Second); ; time.Sleep(100 * time.Millisecond) {
		s.mu.Lock()
		m := s.systems[r.PathValue("system")]
		starting := m != nil && m.State == On && m.run == nil
		if m != nil {
			run = m.run
		}
		s.mu.Unlock()
		if !starting || time.Now().After(end) || r.Context().Err() != nil {
			break
		}
	}
	if run == nil {
		http.Error(w, "it is off", http.StatusConflict)
		return
	}
	up, err := net.Dial("unix", run.Screen)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	ws.Join(w, r, up)
}

type request struct {
	Version string `json:"version"`
	Memory  int    `json:"memory"`
	Disk    int    `json:"disk"`
	Cores   int    `json:"cores"`
	Image   string `json:"image"`
	Clip    *bool  `json:"clip"`
	Folder  *bool  `json:"folder"`
	Sound   *bool  `json:"sound"`
	Name    string `json:"name"`
	At      int    `json:"at"`
}

func (s *Server) act(w http.ResponseWriter, r *http.Request) {
	system, act := r.PathValue("system"), r.PathValue("act")
	var q request
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&q); err != nil && !errors.Is(err, io.EOF) {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	guest, err := s.Catalog.Offer(s.Computer.Kind, system)
	if err == nil {
		do := map[string]func(string, catalog.Guest, request) error{
			"set-up": s.setUp, "cancel": s.cancel, "start": s.start, "pause": s.pause, "off": s.off,
			"change": s.change, "keep": s.keep, "go-back": s.goBack, "remove": s.remove, "eject": s.eject, "show": s.show,
		}[act]
		if do == nil {
			err = errors.New("there is no such button")
		} else {
			err = do(system, guest, q)
		}
	}
	if err != nil {
		refuse(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) find(system string) (*live, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if m := s.systems[system]; m != nil {
		return m, nil
	}
	return nil, errors.New("this system is not set up yet")
}

// able says which versions of each system this app can set up by now.
func (s *Server) able() map[string][]string {
	all := map[string][]string{}
	for _, x := range s.Catalog.Systems {
		all[x.ID] = []string{}
		g, err := s.Catalog.Offer(s.Computer.Kind, x.ID)
		if err != nil || g.Engine == "apple" && s.apple() == "" {
			continue
		}
		for _, v := range g.Versions {
			if g.Engine == "apple" {
				all[x.ID] = append(all[x.ID], v[0])
				continue
			}
			if g.Firmware == "opencore" {
				if _, err := s.Tools.Starter(v[0]); err != nil {
					continue
				}
			}
			if _, ok := s.Sources[v[0]][g.Arch]; ok || g.Get == "file" || v[0] == "file" {
				all[x.ID] = append(all[x.ID], v[0])
			}
		}
	}
	return all
}

// check keeps the sizes within what the system needs and the computer has.
func (s *Server) check(g catalog.Guest, q request) error {
	switch {
	case q.Memory < g.Least(q.Version):
		return fmt.Errorf("it needs %d GB of memory", g.Least(q.Version))
	case q.Memory >= s.Computer.Memory:
		return fmt.Errorf("this computer has %d GB of memory", s.Computer.Memory)
	case q.Disk < g.Disk[0] || q.Disk > 4096:
		return fmt.Errorf("a disk of %d GB does not fit here", q.Disk)
	case q.Cores < 1 || q.Cores > s.Computer.Cores:
		return fmt.Errorf("this computer has %d cores", s.Computer.Cores)
	}
	return nil
}

func (s *Server) setUp(system string, g catalog.Guest, q request) error {
	if !g.HasVersion(q.Version) {
		return errors.New("there is no such version")
	}
	if err := s.check(g, q); err != nil {
		return err
	}
	if !slices.Contains(s.able()[system], q.Version) {
		return fmt.Errorf("%s can't be set up yet in this version", g.Name)
	}
	src, auto := s.Sources[q.Version][g.Arch]
	if q.Image != "" {
		if st, err := os.Stat(q.Image); err != nil || st.IsDir() || !filepath.IsAbs(q.Image) {
			return errors.New("that file can't be opened")
		}
	} else if !auto && (g.Engine != "apple" || q.Version == "file") {
		return errors.New("it needs a file")
	}
	mac := make([]byte, 3)
	_, _ = rand.Read(mac)
	m := &live{State: Making, Step: "Getting it from its makers", Machine: &store.Machine{System: system, Guest: s.Catalog.Offers[s.Computer.Kind][system], Version: q.Version,
		Memory: q.Memory, Disk: q.Disk, Cores: q.Cores, Clip: true, Sound: true, Image: q.Image, Moments: []store.Moment{},
		MAC: fmt.Sprintf("52:54:00:%02x:%02x:%02x", mac[0], mac[1], mac[2])}}
	ctx, stop := context.WithCancel(context.Background())
	m.stop = stop
	s.mu.Lock()
	if s.systems[system] != nil {
		s.mu.Unlock()
		stop()
		return errors.New("this system is already set up")
	}
	s.systems[system] = m
	s.tell()
	s.mu.Unlock()
	go func() {
		err := s.make(ctx, m, g, src)
		stop()
		s.with(func() {
			if err != nil {
				if s.systems[system] == m {
					delete(s.systems, system)
				}
				if ctx.Err() == nil || !errors.Is(err, context.Canceled) {
					s.systems[system] = &live{Machine: m.Machine, State: "failed", Error: err.Error()}
				}
				_ = s.disks(system, g).Remove()
				_ = s.Store.Remove(system)
				return
			}
			m.State, m.Step, m.Done = Ready, "", 100
		})
	}()
	return nil
}

func (s *Server) make(ctx context.Context, m *live, g catalog.Guest, src catalog.Source) error {
	if g.Engine == "apple" {
		return s.makeApple(ctx, m)
	}
	if m.Image == "" {
		path, err := get.Fetch(ctx, src, s.Store.Images(), func(done, all int64) {
			s.with(func() { m.Done = 95 * float64(done) / float64(max(all, 1)) })
		})
		if err != nil {
			return err
		}
		m.Image = path
	}
	s.with(func() { m.Done, m.Step = 96, "Making room for it" })
	if err := s.Store.Save(m.Machine); err != nil {
		return err
	}
	fw, err := s.Tools.Firmware(g.Arch, g.Firmware, qemu.Accel(s.Computer.Accel, g.Arch, s.Computer.Arch))
	if err != nil {
		return err
	}
	if kind := qemu.DiskKind(m.Image); kind != "" { // a whole system, ready to start
		if err := s.Tools.CopyDisk(kind, m.Image, s.Store.DiskFile(m.System), m.Disk); err != nil {
			return err
		}
		n := *m.Machine
		n.Image = ""
		if err := s.write(m, n); err != nil {
			return err
		}
	} else if err := s.Tools.Image("create", "-q", "-f", "qcow2", s.Store.DiskFile(m.System), fmt.Sprintf("%dG", m.Disk)); err != nil {
		return err
	}
	if err := s.Tools.Image("convert", "-f", "raw", "-O", "qcow2", fw.Vars, s.Store.VarsFile(m.System)); err != nil {
		return err
	}
	return ctx.Err()
}

func (s *Server) cancel(system string, _ catalog.Guest, _ request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	if m.stop != nil && m.State == Making {
		m.stop()
		return nil
	}
	if m.State == "failed" {
		s.with(func() { delete(s.systems, system) })
	}
	return nil
}

func (s *Server) start(system string, g catalog.Guest, _ request) error {
	return s.startFrom(system, g, "")
}

func (s *Server) startFrom(system string, g catalog.Guest, moment string) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	s.mu.Lock()
	state, run := m.State, m.run
	if state == Ready {
		m.State, m.Error = On, "" // taken, so that two presses start it once
	}
	s.mu.Unlock()
	switch state {
	case On:
		return nil
	case Paused:
		return run.Control.Do("cont", nil, nil) // RESUME sets the state
	case Ready:
	default:
		return errors.New("it is not ready yet")
	}
	at := func(kind string) string { return filepath.Join(s.sockets, system+"."+kind) }
	var fw qemu.Firmware
	if g.Engine == "apple" {
		run, err = s.startApple(m, g, at("ctl"))
	} else if fw, err = s.Tools.Firmware(g.Arch, g.Firmware, qemu.Accel(s.Computer.Accel, g.Arch, s.Computer.Arch)); err == nil {
		p := qemu.Plan{Guest: m.Guest, Arch: g.Arch, HostArch: s.Computer.Arch, HostOS: s.Computer.OS, Accel: s.Computer.Accel, Name: g.Name,
			Memory: m.Memory, Cores: m.Cores, MAC: m.MAC, Code: fw.Code, Guarded: fw.Guarded, Vars: s.Store.VarsFile(system), Disk: s.Store.DiskFile(system), Image: m.Image,
			Control: at("ctl"), Screen: at("scr"), Clip: m.Clip, Sound: m.Sound && hasSound(), Moment: moment}
		if g.Firmware == "opencore" {
			p.Graphics = !strings.HasPrefix(m.Version, "10.")
			p.Starter, err = s.Tools.Starter(m.Version)
		}
		if g.TPM {
			p.TPM, p.TPMAt = filepath.Join(s.Store.Dir(system), "tpm"), at("tpm")
		}
		if err == nil {
			turnOn := func() (*qemu.Run, error) {
				return qemu.Start(s.Tools, p, s.Store.Dir(system), func(name string) { s.heard(m, name) }, func(r *qemu.Run, e error) { s.ended(m, r, e) })
			}
			if run, err = turnOn(); err != nil && p.Sound { // a computer without a speaker is no reason to stay off
				p.Sound = false
				run, err = turnOn()
			}
		}
	}
	s.with(func() {
		if err != nil {
			m.State, m.Error = Ready, err.Error()
			return
		}
		if run.Ended() {
			m.State, m.Step = Ready, ""
			if why := run.Why(); why != nil {
				m.Error = why.Error()
			}
			return
		}
		m.run = run
	})
	return err
}

// hasSound is false on a Linux without anyone signed in at its screen: QEMU won't start there with sound.
func hasSound() bool { return runtime.GOOS != "linux" || os.Getenv("XDG_RUNTIME_DIR") != "" }

func (s *Server) heard(m *live, name string) {
	if state := map[string]string{"STOP": Paused, "RESUME": On}[name]; state != "" {
		s.with(func() {
			if m.State != Ready {
				m.State = state
			}
			if state == On && m.Step == lowBattery {
				m.Step = ""
			}
		})
	}
}

// ended hears of every run that is over. One that never got going says nothing here.
func (s *Server) ended(m *live, run *qemu.Run, err error) {
	s.with(func() {
		if m.run != run {
			return
		}
		m.State, m.Step, m.run = Ready, "", nil
		if err != nil {
			m.Error = err.Error()
		}
	})
}

func (s *Server) running(system string) (*live, *qemu.Run, error) {
	m, err := s.find(system)
	if err != nil {
		return nil, nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if m.run == nil {
		return m, nil, errors.New("it is off")
	}
	return m, m.run, nil
}

func (s *Server) pause(system string, _ catalog.Guest, _ request) error {
	_, run, err := s.running(system)
	if err != nil {
		return err
	}
	return run.Control.Do("stop", nil, nil)
}

func (s *Server) off(system string, _ catalog.Guest, _ request) error {
	m, run, err := s.running(system)
	if err != nil {
		return nil // off already
	}
	s.with(func() { m.Step = "Turning off" }) // it may take a while to close its programs
	go s.turnOff(m, run)
	return nil
}

// turnOff asks the system to end by itself, as its own power button does.
func (s *Server) turnOff(m *live, run *qemu.Run) {
	if s.stateOf(m) == Paused { // asleep it would not hear that
		_ = run.Control.Do("cont", nil, nil)
	}
	run.Off(40 * time.Second)
}

func (s *Server) change(system string, g catalog.Guest, q request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	n := *m.Machine
	set := func(at *int, v int) {
		if v != 0 {
			*at = v
		}
	}
	set(&n.Memory, q.Memory)
	set(&n.Cores, q.Cores)
	if q.Disk != 0 && q.Disk != n.Disk {
		if q.Disk < n.Disk {
			return errors.New("a disk can grow, but not shrink")
		}
		if s.stateOf(m) != Ready {
			return errors.New("turn it off first to make its disk bigger")
		}
		if len(n.Moments) > 0 {
			return errors.New("a system with saved moments keeps its disk size")
		}
		n.Disk = q.Disk
	}
	if err := s.check(g, request{Version: n.Version, Memory: n.Memory, Disk: n.Disk, Cores: n.Cores}); err != nil {
		return err
	}
	if n.Disk != m.Disk {
		if err := s.disks(system, g).Resize(n.Disk); err != nil {
			return err
		}
	}
	if q.Clip != nil {
		n.Clip = *q.Clip
	}
	if q.Sound != nil {
		n.Sound = *q.Sound
	}
	if q.Folder != nil {
		n.Folder = *q.Folder
	}
	if err := s.write(m, n); err != nil {
		return err
	}
	return s.lookAtFolder()
}

// write keeps the new settings on disk first, and only then uses them.
func (s *Server) write(m *live, n store.Machine) error {
	if err := s.Store.Save(&n); err != nil {
		return err
	}
	s.with(func() { *m.Machine = n })
	return nil
}

func (s *Server) eject(system string, _ catalog.Guest, _ request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	n := *m.Machine
	n.Image = ""
	return s.write(m, n)
}

func (s *Server) keep(system string, g catalog.Guest, q request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	name := strings.TrimSpace(q.Name)
	if name == "" {
		return errors.New("it needs a name")
	}
	x := store.Moment{Tag: "m" + token()[:12], Name: name, At: time.Now().UnixMilli(), Memory: m.Memory, Cores: m.Cores}
	s.mu.Lock()
	run := m.run
	s.mu.Unlock()
	if run != nil && (s.Computer.OffForMoments || g.OffForMoments) {
		return errors.New("here a moment can only be saved while the system is off")
	}
	if run != nil {
		x.Live = true
		err = run.Control.Save(x.Tag)
	} else {
		err = s.disks(system, g).Keep(x.Tag)
	}
	if err != nil {
		return err
	}
	n := *m.Machine
	n.Moments = append([]store.Moment{x}, n.Moments...)
	return s.write(m, n)
}

func (s *Server) stateOf(m *live) string { s.mu.Lock(); defer s.mu.Unlock(); return m.State }

func (s *Server) goBack(system string, g catalog.Guest, q request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	if q.At < 0 || q.At >= len(m.Moments) {
		return errors.New("there is no such moment")
	}
	x := m.Moments[q.At]
	if _, run, err := s.running(system); err == nil { // what is open now is given up, as the question said
		_ = run.Control.Do("quit", nil, nil)
		for i := 0; i < 100 && s.stateOf(m) != Ready; i++ {
			time.Sleep(100 * time.Millisecond)
		}
	}
	if s.stateOf(m) != Ready {
		return errors.New("it did not turn off")
	}
	if x.Live { // memory and cores have to be as they were
		n := *m.Machine
		n.Memory, n.Cores = x.Memory, x.Cores
		if err := s.write(m, n); err != nil {
			return err
		}
		return s.startFrom(system, g, x.Tag)
	}
	return s.disks(system, g).Back(x.Tag)
}

func (s *Server) remove(system string, g catalog.Guest, _ request) error {
	m, err := s.find(system)
	if err != nil {
		return err
	}
	if s.stateOf(m) != Ready {
		return errors.New("turn it off first")
	}
	if err := s.disks(system, g).Remove(); err != nil {
		return err
	}
	if err := s.Store.Remove(system); err != nil {
		return err
	}
	s.with(func() { delete(s.systems, system) })
	return s.lookAtFolder()
}

func (s *Server) quit(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNoContent)
	go func() { time.Sleep(300 * time.Millisecond); s.Quit() }() // the answer goes first
}

// Close turns everything off before the app ends.
func (s *Server) Close() {
	var wg sync.WaitGroup
	close(s.closed)
	s.mu.Lock()
	for _, m := range s.systems {
		if m.stop != nil {
			m.stop()
		}
		if m.run != nil {
			run := m.run
			wg.Go(func() { s.turnOff(m, run) })
		}
	}
	s.mu.Unlock()
	wg.Wait()
	_ = os.RemoveAll(s.sockets)
}
