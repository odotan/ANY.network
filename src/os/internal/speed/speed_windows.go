package speed

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"syscall"
	"time"
)

// Started is when Windows started.
func Started() time.Time {
	ms, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetTickCount64").Call()
	return time.Now().Add(-time.Duration(ms) * time.Millisecond)
}

func quiet(name string, args ...string) *exec.Cmd {
	c := exec.Command(name, args...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	return c
}

// Present says whether Windows already runs on a hypervisor, as it does with
// some of its security turned on. Then nothing new can go wrong.
func Present() bool {
	out, _ := quiet("powershell", "-NoProfile", "-Command", "(Get-CimInstance Win32_ComputerSystem).HypervisorPresent").Output()
	return strings.TrimSpace(string(out)) == "True"
}

// Run is a Shell. 3010 is how Windows says that it worked and needs a restart.
func Run(name string, args ...string) (string, error) {
	out, err := quiet(name, args...).CombinedOutput()
	var ended *exec.ExitError
	if errors.As(err, &ended) && ended.ExitCode() == 3010 {
		err = nil
	}
	if err != nil {
		return "", fmt.Errorf("%s %s: %s", name, strings.Join(args, " "), strings.TrimSpace(string(out)))
	}
	return string(out), nil
}

func why(file string) string { return file + ".why" }

// Main is the part that runs with the administrator's rights.
func Main(step, file string) int {
	if err := Do(step, file, Run); err != nil {
		_ = os.WriteFile(why(file), []byte(err.Error()), 0o600)
		return 1
	}
	return 0
}

func quote(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }

// Ask starts this program again with the administrator's rights. Windows asks the person first.
func Ask(step, file string) error {
	me, err := os.Executable()
	if err != nil {
		return err
	}
	_ = os.Remove(why(file))
	err = quiet("powershell", "-NoProfile", "-Command", fmt.Sprintf(
		`$p = Start-Process -FilePath %s -ArgumentList 'speed',%s,%s -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode`,
		quote(me), quote(step), quote(`"`+file+`"`))).Run()
	if err == nil {
		return nil
	}
	if b, e := os.ReadFile(why(file)); e == nil {
		_ = os.Remove(why(file))
		return errors.New(string(b))
	}
	return errors.New("Windows did not allow it")
}

func StartAgain() error { return quiet("shutdown", "/r", "/t", "0").Run() }
