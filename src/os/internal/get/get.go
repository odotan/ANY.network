// Package get downloads a system's installer from its makers and checks it
// against the checksum that they publish.
package get

import (
	"bufio"
	"context"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/hex"
	"errors"
	"fmt"
	"hash"
	"io"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"

	"any.network/anyos/internal/catalog"
)

type File struct {
	Name, URL, Sum string
	header         http.Header // what the server wants to see, if anything
	check          check       // when the makers sign their file in their own way
}

// A check follows a file as it comes in, and says at the end whether it is whole.
type check interface {
	io.Writer
	Reset()
	Whole() bool
}

type summed struct {
	hash.Hash
	want string
}

func (s summed) Whole() bool { return hex.EncodeToString(s.Sum(nil)) == s.want }

var (
	// "sum  name" and "sum *name", as sha256sum writes them.
	plain = regexp.MustCompile(`^([0-9a-f]{64}|[0-9a-f]{128})\s+\*?(\S+)$`)
	// "SHA256 (name) = sum", as Fedora writes them.
	tagged = regexp.MustCompile(`^SHA(?:256|512) \((\S+)\) = ([0-9a-f]{64}|[0-9a-f]{128})$`)
)

// Pick finds the wanted file in a list of checksums. The last match is the newest.
func Pick(list io.Reader, src catalog.Source) (f File, err error) {
	want, err := regexp.Compile(src.Match)
	if err != nil {
		return f, err
	}
	base, err := url.Parse(src.Sums)
	if err != nil {
		return f, err
	}
	for s := bufio.NewScanner(list); s.Scan(); {
		line, name, sum := strings.TrimSpace(s.Text()), "", ""
		if m := plain.FindStringSubmatch(line); m != nil {
			sum, name = m[1], m[2]
		} else if m := tagged.FindStringSubmatch(line); m != nil {
			name, sum = m[1], m[2]
		}
		if name != "" && filepath.Base(name) == name && want.MatchString(name) {
			f = File{Name: name, URL: base.JoinPath("..", name).String(), Sum: sum}
		}
	}
	if f.Name == "" {
		return f, errors.New("the makers' list has no such file any more")
	}
	return f, nil
}

func open(ctx context.Context, address string, header http.Header, from int64) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", address, nil)
	if err != nil {
		return nil, err
	}
	for k, v := range header {
		req.Header[k] = v
	}
	if from > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", from))
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	if res.StatusCode != 200 && res.StatusCode != 206 {
		res.Body.Close()
		return nil, fmt.Errorf("%s answered %s", req.URL.Host, res.Status)
	}
	return res, nil
}

func hasher(sum string) check {
	if len(sum) == 128 {
		return summed{sha512.New(), sum}
	}
	return summed{sha256.New(), sum}
}

func find(ctx context.Context, src catalog.Source) (File, error) {
	if src.Board != "" {
		return apple(ctx, src)
	}
	res, err := open(ctx, src.Sums, nil, 0)
	if err != nil {
		return File{}, err
	}
	defer res.Body.Close()
	f, err := Pick(io.LimitReader(res.Body, 1<<20), src)
	f.check = hasher(f.Sum)
	return f, err
}

type later struct{}

func (later) Write(b []byte) (int, error) { return len(b), nil }
func (later) Reset()                      {}
func (later) Whole() bool                 { return true }

// FetchChecked brings a file that whoever uses it checks: Apple's own part of
// macOS does that with the macOS that it installs.
func FetchChecked(ctx context.Context, address, dir string, progress func(done, all int64)) (string, error) {
	u, err := url.Parse(address)
	if err != nil || u.Scheme != "https" {
		return "", errors.New("that address can't be used")
	}
	return bring(ctx, File{Name: path.Base(u.Path), URL: address, check: later{}}, dir, progress)
}

// Fetch brings the file into dir and returns its path. It goes on with a
// download that stopped halfway, and keeps nothing that fails the check.
func Fetch(ctx context.Context, src catalog.Source, dir string, progress func(done, all int64)) (string, error) {
	f, err := find(ctx, src)
	if err != nil {
		return "", err
	}
	return bring(ctx, f, dir, progress)
}

func bring(ctx context.Context, f File, dir string, progress func(done, all int64)) (string, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	path, part := filepath.Join(dir, f.Name), filepath.Join(dir, f.Name+".part")
	if _, err := os.Stat(path); err == nil {
		return path, nil
	}
	out, err := os.OpenFile(part, os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return "", err
	}
	defer out.Close()
	have, err := io.Copy(f.check, out)
	if err != nil {
		return "", err
	}
	res, err := open(ctx, f.URL, f.header, have)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if have > 0 && res.StatusCode == 200 { // the server started over, so do we
		have = 0
		f.check.Reset()
		if _, err := out.Seek(0, 0); err != nil {
			return "", err
		}
		if err := out.Truncate(0); err != nil {
			return "", err
		}
	}
	all := have + res.ContentLength
	buf := make([]byte, 1<<20)
	for {
		n, err := res.Body.Read(buf)
		if n > 0 {
			if _, e := out.Write(buf[:n]); e != nil {
				return "", e
			}
			_, _ = f.check.Write(buf[:n])
			have += int64(n)
			progress(have, all)
		}
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", err
		}
	}
	out.Close()
	if !f.check.Whole() {
		os.Remove(part)
		return "", errors.New("the file did not match its makers' checksum, so it was thrown away")
	}
	return path, os.Rename(part, path)
}
