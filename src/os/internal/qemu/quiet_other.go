//go:build !windows

package qemu

import "os/exec"

func quiet(*exec.Cmd) {}
