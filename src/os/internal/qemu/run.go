package qemu

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"any.network/anyos/internal/quiet"
)

// A Run is one system that is on.
type Run struct {
	Control *Control
	Screen  string // the socket where its screen can be seen (VNC)
	cmd     *exec.Cmd
	tpm     *exec.Cmd
	done    chan struct{}
	why     error // why it ended, when that was not on purpose
}

// Why says what made it end. Ask only once it has.
func (r *Run) Why() error { return r.why }

// Start turns a system on. logs is a folder of this system; ended is called
// once when it is off again, however that came about.
func Start(t Tools, p Plan, logs string, event func(string), ended func(*Run, error)) (*Run, error) {
	program, err := t.Program(SystemProgram(p.Arch))
	if err != nil {
		return nil, err
	}
	r := &Run{Screen: p.Screen, done: make(chan struct{})}
	if p.TPM == "" || t.PlaysTPM(p.Arch) {
		p.TPMAt = ""
	}
	for _, s := range []string{p.Control, p.Screen, p.TPMAt} {
		if s != "" {
			_ = os.Remove(s) // left over from a crash
		}
	}
	if p.TPM != "" {
		if err := os.MkdirAll(p.TPM, 0o700); err != nil {
			return nil, err
		}
	}
	if p.TPMAt != "" {
		if err := r.startTPM(t, p.TPMAt, p.TPM); err != nil {
			return nil, err
		}
	}
	args, err := Args(p)
	if err != nil {
		r.stopTPM()
		return nil, err
	}
	if own := filepath.Join(filepath.Dir(program), "share"); exists(own) {
		args = append(args, "-L", own) // where our own keeps the small programs of its parts
	}
	if err := r.launch(program, args, p.Control, logs, event, ended); err != nil {
		return nil, err
	}
	if p.Moment != "" {
		err := r.Control.Load(p.Moment)
		if err == nil {
			err = r.Control.Do("cont", nil, nil)
		}
		if err != nil {
			r.Kill()
			return nil, fmt.Errorf("that moment can't be opened: %w", err)
		}
	}
	return r, nil
}

// StartOther turns on a system that another program than QEMU runs, which
// understands the same words at control. It shows its own window.
func StartOther(program string, args []string, control, logs string, event func(string), ended func(*Run, error)) (*Run, error) {
	_ = os.Remove(control)
	r := &Run{done: make(chan struct{})}
	return r, r.launch(program, args, control, logs, event, ended)
}

func (r *Run) launch(program string, args []string, control, logs string, event func(string), ended func(*Run, error)) error {
	log, err := os.Create(filepath.Join(logs, "qemu.log"))
	if err != nil {
		r.stopTPM()
		return err
	}
	fmt.Fprintf(log, "%s %s\n\n", program, strings.Join(args, " "))
	r.cmd = exec.Command(program, args...)
	r.cmd.Stdout, r.cmd.Stderr = log, log
	quiet.It(r.cmd)
	if err := r.cmd.Start(); err != nil {
		r.stopTPM()
		log.Close()
		return err
	}
	go func() {
		err := r.cmd.Wait()
		log.Close()
		r.stopTPM()
		if err != nil {
			r.why = errors.New(lastLine(log.Name()))
		}
		close(r.done)
		ended(r, r.why)
	}()
	type hello struct {
		c   *Control
		err error
	}
	ready := make(chan hello, 1)
	go func() { c, err := Dial(control, 20*time.Second, event); ready <- hello{c, err} }()
	select {
	case h := <-ready:
		if h.err != nil {
			select { // it says itself why it ended
			case <-r.done:
				return errors.New(lastLine(log.Name()))
			case <-time.After(2 * time.Second):
			}
			r.Kill()
			return h.err
		}
		r.Control = h.c
		return nil
	case <-r.done:
		return errors.New(lastLine(log.Name()))
	}
}

func (r *Run) startTPM(t Tools, socket, dir string) error {
	p, err := t.Program("swtpm")
	if err != nil {
		return errors.New("Windows 11 asks for a security chip (TPM), and the part that plays one is missing")
	}
	r.tpm = exec.Command(p, "socket", "--tpm2", "--terminate", "--tpmstate", "dir="+dir, "--ctrl", "type=unixio,path="+socket)
	quiet.It(r.tpm)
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
	return "the engine stopped without a word"
}
