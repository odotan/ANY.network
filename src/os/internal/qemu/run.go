package qemu

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// A Run is one system that is on.
type Run struct {
	Control *Control
	Screen  string // the socket where its screen can be seen (VNC)
	cmd     *exec.Cmd
	tpm     *exec.Cmd
	done    chan struct{}
}

// Start turns a system on. logs and tpm are folders of this system; ended is
// called once when it is off again, however that came about.
func Start(t Tools, p Plan, logs, tpm string, event func(string), ended func(error)) (*Run, error) {
	program, err := t.Program(SystemProgram(p.Arch))
	if err != nil {
		return nil, err
	}
	r := &Run{Screen: p.Screen, done: make(chan struct{})}
	for _, s := range []string{p.Control, p.Screen, p.TPM} {
		if s != "" {
			_ = os.Remove(s) // left over from a crash
		}
	}
	if p.TPM != "" {
		if err := r.startTPM(t, p.TPM, tpm); err != nil {
			return nil, err
		}
	}
	args, err := Args(p)
	if err != nil {
		r.stopTPM()
		return nil, err
	}
	log, err := os.Create(filepath.Join(logs, "qemu.log"))
	if err != nil {
		r.stopTPM()
		return nil, err
	}
	fmt.Fprintf(log, "%s %s\n\n", program, strings.Join(args, " "))
	r.cmd = exec.Command(program, args...)
	r.cmd.Stdout, r.cmd.Stderr = log, log
	quiet(r.cmd)
	if err := r.cmd.Start(); err != nil {
		r.stopTPM()
		log.Close()
		return nil, err
	}
	go func() {
		err := r.cmd.Wait()
		log.Close()
		r.stopTPM()
		close(r.done)
		if err != nil {
			err = errors.New(lastLine(log.Name()))
		}
		ended(err)
	}()
	type hello struct {
		c   *Control
		err error
	}
	ready := make(chan hello, 1)
	go func() { c, err := Dial(p.Control, 20*time.Second, event); ready <- hello{c, err} }()
	select {
	case h := <-ready:
		if h.err != nil {
			r.Kill()
			return nil, h.err
		}
		r.Control = h.c
		return r, nil
	case <-r.done:
		return nil, errors.New(lastLine(log.Name()))
	}
}

func (r *Run) startTPM(t Tools, socket, dir string) error {
	p, err := t.Program("swtpm")
	if err != nil {
		return errors.New("Windows 11 asks for a security chip (TPM), and the part that plays one is missing")
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	r.tpm = exec.Command(p, "socket", "--tpm2", "--terminate", "--tpmstate", "dir="+dir, "--ctrl", "type=unixio,path="+socket)
	quiet(r.tpm)
	if err := r.tpm.Start(); err != nil {
		return err
	}
	for i := 0; i < 100 && !exists(socket); i++ {
		time.Sleep(20 * time.Millisecond)
	}
	return nil
}

func (r *Run) stopTPM() {
	if r.tpm != nil && r.tpm.Process != nil {
		_ = r.tpm.Process.Kill()
		_ = r.tpm.Wait()
		r.tpm = nil
	}
}

// Off asks the system to turn itself off, and pulls the plug if it won't.
func (r *Run) Off(patience time.Duration) {
	_ = r.Control.Do("system_powerdown", nil, nil)
	select {
	case <-r.done:
	case <-time.After(patience):
		_ = r.Control.Do("quit", nil, nil)
		select {
		case <-r.done:
		case <-time.After(10 * time.Second):
			r.Kill()
		}
	}
}

// Ended says whether it is off already.
func (r *Run) Ended() bool {
	select {
	case <-r.done:
		return true
	default:
		return false
	}
}

func (r *Run) Kill() { _ = r.cmd.Process.Kill(); <-r.done }

func lastLine(file string) string {
	b, _ := os.ReadFile(file)
	lines := strings.Split(strings.TrimSpace(string(b)), "\n")
	if l := lines[len(lines)-1]; len(lines) > 1 && l != "" {
		return l
	}
	return "QEMU stopped without a word"
}
