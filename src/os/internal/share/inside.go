package share

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/net/webdav"
)

var scriptSum = func() string { b := sha256.Sum256([]byte(script)); return base64.StdEncoding.EncodeToString(b[:]) }()

// within says whether a path still is in the folder after its links are followed.
// A part that doesn't exist yet counts by the folder it would be in.
func within(dir, at string) bool {
	root, err := filepath.EvalSymlinks(dir)
	if err != nil {
		return false
	}
	for {
		real, err := filepath.EvalSymlinks(at)
		if err == nil {
			rel, err := filepath.Rel(root, real)
			return err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
		}
		if _, e := os.Lstat(at); e == nil || filepath.Dir(at) == at { // a link to nowhere
			return false
		}
		at = filepath.Dir(at)
	}
}

// inside is the folder without the ways out of it: a link in there that points
// somewhere else on the computer is not followed.
type inside struct {
	webdav.Dir
	root string
}

func (d inside) ok(name string) error {
	if !within(d.root, filepath.Join(d.root, filepath.FromSlash(name))) {
		return os.ErrPermission
	}
	return nil
}

func (d inside) Mkdir(ctx context.Context, name string, perm os.FileMode) error {
	if err := d.ok(name); err != nil {
		return err
	}
	return d.Dir.Mkdir(ctx, name, 0o755)
}

func (d inside) OpenFile(ctx context.Context, name string, flag int, _ os.FileMode) (webdav.File, error) {
	if err := d.ok(name); err != nil {
		return nil, err
	}
	return d.Dir.OpenFile(ctx, name, flag, 0o644) // never a program that starts by itself
}

func (d inside) RemoveAll(ctx context.Context, name string) error {
	if err := d.ok(name); err != nil {
		return err
	}
	return d.Dir.RemoveAll(ctx, name)
}

func (d inside) Rename(ctx context.Context, from, to string) error {
	for _, n := range []string{from, to} {
		if err := d.ok(n); err != nil {
			return err
		}
	}
	return d.Dir.Rename(ctx, from, to)
}

func (d inside) Stat(ctx context.Context, name string) (os.FileInfo, error) {
	if err := d.ok(name); err != nil {
		return nil, err
	}
	return d.Dir.Stat(ctx, name)
}
