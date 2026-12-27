// Package quiet keeps Windows from opening a black window for a helper program.
package quiet

import (
	"os/exec"
	"syscall"
)

const noWindow = 0x08000000 // CREATE_NO_WINDOW

func It(c *exec.Cmd) *exec.Cmd {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: noWindow}
	return c
}
