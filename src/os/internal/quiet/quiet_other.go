//go:build !windows

// Package quiet keeps Windows from opening a black window for a helper program.
package quiet

import "os/exec"

func It(c *exec.Cmd) *exec.Cmd { return c }
