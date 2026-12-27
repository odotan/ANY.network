package server

import (
	"context"
	"fmt"

	"any.network/anyos/internal/apple"
	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/get"
	"any.network/anyos/internal/qemu"
)

// disks is what happens to the disk of a system while it is off. QEMU's
// systems and Apple's keep theirs in their own way.
type disks interface {
	Keep(tag string) error
	Back(tag string) error
	Resize(gb int) error
	Remove() error
}

func (s *Server) disks(system string, g catalog.Guest) disks {
	if g.Engine == "apple" {
		return apple.Disks{Dir: s.Store.Dir(system)}
	}
	return qemuDisks{s.Tools, s.Store.DiskFile(system), s.Store.VarsFile(system)}
}

type qemuDisks struct {
	tools      qemu.Tools
	disk, vars string
}

func (d qemuDisks) both(do, tag string) error {
	if err := d.tools.Image("snapshot", do, tag, d.disk); err != nil {
		return err
	}
	return d.tools.Image("snapshot", do, tag, d.vars)
}
func (d qemuDisks) Keep(tag string) error { return d.both("-c", tag) }
func (d qemuDisks) Back(tag string) error { return d.both("-a", tag) }
func (d qemuDisks) Resize(gb int) error {
	return d.tools.Image("resize", "-q", d.disk, fmt.Sprintf("%dG", gb))
}
func (d qemuDisks) Remove() error { return nil } // the store knows these files

// apple is Apple's own part, or "" where there is none.
func (s *Server) apple() apple.Program {
	s.appleOnce.Do(func() {
		if path, err := s.Tools.Program("any-mac"); err == nil && s.Computer.OS == "darwin" && apple.Program(path).Able() {
			s.appleIs = apple.Program(path)
		}
	})
	return s.appleIs
}

// makeApple installs macOS from start to end: there is nothing to do in its window.
func (s *Server) makeApple(ctx context.Context, m *live) error {
	image, gotten := m.Image, 0.0
	if image == "" {
		address, err := s.apple().Latest(ctx)
		if err != nil {
			return err
		}
		if image, err = get.FetchChecked(ctx, address, s.Store.Images(), func(done, all int64) {
			s.with(func() { m.Done = 50 * float64(done) / float64(max(all, 1)) })
		}); err != nil {
			return err
		}
		gotten = 50
	}
	n := *m.Machine
	n.Image = "" // it isn't needed again
	if err := s.write(m, n); err != nil {
		return err
	}
	s.with(func() { m.Done, m.Step = gotten, "Installing" })
	return s.apple().Install(ctx, image, s.Store.Dir(m.System), m.Disk, func(at float64) {
		s.with(func() { m.Done = gotten + (99-gotten)*at })
	})
}

func (s *Server) startApple(m *live, g catalog.Guest, control string) (*qemu.Run, error) {
	p := apple.Plan{Dir: s.Store.Dir(m.System), Control: control, Name: g.Name, MAC: m.MAC, Memory: m.Memory, Cores: m.Cores, Sound: m.Sound}
	s.mu.Lock()
	if m.Folder && s.shared != nil {
		p.Share = s.shared.Dir // macOS shows it among its own disks
	}
	s.mu.Unlock()
	return qemu.StartOther(string(s.apple()), apple.Args(p), control, s.Store.Dir(m.System), func(name string) { s.heard(m, name) }, func(r *qemu.Run, e error) { s.ended(m, r, e) })
}

// show brings a system's own window to the front.
func (s *Server) show(system string, _ catalog.Guest, _ request) error {
	_, run, err := s.running(system)
	if err != nil {
		return err
	}
	return run.Control.Do("show", nil, nil)
}
