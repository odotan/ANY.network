package qemu

import (
	"os/exec"
	"syscall"
)

// quiet keeps Windows from opening a black window for a helper program.
func quiet(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }
