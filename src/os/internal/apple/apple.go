// Package apple runs macOS on a Mac with an Apple chip. The work is done by
// Apple's own part of macOS, which engine/apple/any-mac.swift opens.
package apple

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
)

// Program is any-mac, beside the engine.
type Program string

// Able says whether this Mac can run another macOS inside.
func (p Program) Able() bool {
	out, _ := exec.Command(string(p), "able").Output()
	return strings.TrimSpace(string(out)) == "true"
}

// Latest is where Apple keeps the newest macOS that this Mac can run.
func (p Program) Latest(ctx context.Context) (string, error) {
	out, err := exec.CommandContext(ctx, string(p), "latest").Output()
	if err != nil {
		return "", said(err)
	}
	address, _, _ := strings.Cut(string(out), " ")
	if !strings.HasPrefix(address, "https://") || !strings.HasSuffix(address, ".ipsw") {
		return "", errors.New("Apple gave no macOS for this Mac")
	}
	return address, nil
}

// Install puts the macOS in image on a new disk of size GB in dir. It checks
// Apple's signature by itself: a changed file is refused.
func (p Program) Install(ctx context.Context, image, dir string, size int, progress func(float64)) error {
	c := exec.CommandContext(ctx, string(p), "install", "--dir", dir, "--image", image, "--disk", strconv.Itoa(size))
	var last strings.Builder
	c.Stderr = &last
	out, err := c.StdoutPipe()
	if err != nil {
		return err
	}
	if err := c.Start(); err != nil {
		return err
	}
	for s := bufio.NewScanner(out); s.Scan(); {
		if at, ok := strings.CutPrefix(s.Text(), "PROGRESS "); ok {
			if f, err := strconv.ParseFloat(at, 64); err == nil {
				progress(f)
			}
		}
	}
	if err := c.Wait(); err != nil {
		if s := strings.TrimSpace(last.String()); s != "" && ctx.Err() == nil {
			return errors.New(s)
		}
		return err
	}
	return nil
}

type Plan struct {
	Dir, Control, Name, MAC, Share string
	Memory, Cores                  int
	Sound                          bool
}

func Args(p Plan) []string {
	a := []string{"run", "--dir", p.Dir, "--control", p.Control, "--name", p.Name, "--mac", p.MAC, "--memory", strconv.Itoa(p.Memory), "--cores", strconv.Itoa(p.Cores)}
	if p.Sound {
		a = append(a, "--sound")
	}
	if p.Share != "" {
		a = append(a, "--share", p.Share)
	}
	return a
}

// The files of a system. A moment is a second set of them, which takes no room
// of its own until one of the two changes (Apple's file system copies like that).
var files = []string{"disk.img", "start.img"}

type Disks struct{ Dir string }

func (d Disks) moment(tag string) string { return filepath.Join(d.Dir, "moments", tag) }

func (d Disks) Keep(tag string) error { return clone(d.Dir, d.moment(tag)) }

func (d Disks) Back(tag string) error { return clone(d.moment(tag), d.Dir) }

func (d Disks) Resize(gb int) error {
	return os.Truncate(filepath.Join(d.Dir, "disk.img"), int64(gb)<<30)
}

func clone(from, to string) error {
	if err := os.MkdirAll(to, 0o700); err != nil {
		return err
	}
	for _, f := range files { // all copies first, so that nothing is lost when there is no room
		if out, err := exec.Command("cp", copying, filepath.Join(from, f), filepath.Join(to, f+".new")).CombinedOutput(); err != nil {
			return fmt.Errorf("it could not be copied: %s", strings.TrimSpace(string(out)))
		}
	}
	for _, f := range files {
		if err := os.Rename(filepath.Join(to, f+".new"), filepath.Join(to, f)); err != nil {
			return err
		}
	}
	return nil
}

// Remove deletes what belongs to the system, and nothing else in its folder.
func (d Disks) Remove() error {
	if err := os.RemoveAll(filepath.Join(d.Dir, "moments")); err != nil {
		return err
	}
	for _, f := range append([]string{"mac.json"}, files...) {
		if err := os.Remove(filepath.Join(d.Dir, f)); err != nil && !os.IsNotExist(err) {
			return err
		}
	}
	return nil
}

func said(err error) error {
	var e *exec.ExitError
	if errors.As(err, &e) {
		if s := strings.TrimSpace(string(e.Stderr)); s != "" {
			return errors.New(s)
		}
	}
	return err
}
