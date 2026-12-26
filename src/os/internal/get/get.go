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
	"path/filepath"
	"regexp"
	"strings"

	"any.network/anyos/internal/catalog"
)

type File struct{ Name, URL, Sum string }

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
			f = File{name, base.JoinPath("..", name).String(), sum}
		}
	}
	if f.Name == "" {
		return f, errors.New("the makers' list has no such file any more")
	}
	return f, nil
}

func open(ctx context.Context, address string, from int64) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", address, nil)
	if err != nil {
		return nil, err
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

func hasher(sum string) hash.Hash {
	if len(sum) == 128 {
		return sha512.New()
	}
	return sha256.New()
}

// Fetch brings the file into dir and returns its path. It goes on with a
// download that stopped halfway, and keeps nothing that fails the check.
func Fetch(ctx context.Context, src catalog.Source, dir string, progress func(done, all int64)) (string, error) {
	res, err := open(ctx, src.Sums, 0)
	if err != nil {
		return "", err
	}
	f, err := Pick(io.LimitReader(res.Body, 1<<20), src)
	res.Body.Close()
	if err != nil {
		return "", err
	}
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
	sum := hasher(f.Sum)
	have, err := io.Copy(sum, out)
	if err != nil {
		return "", err
	}
	res, err = open(ctx, f.URL, have)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if have > 0 && res.StatusCode == 200 { // the server started over, so do we
		have = 0
		sum.Reset()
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
			sum.Write(buf[:n])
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
	if hex.EncodeToString(sum.Sum(nil)) != f.Sum {
		os.Remove(part)
		return "", errors.New("the file did not match its makers' checksum, so it was thrown away")
	}
	return path, os.Rename(part, path)
}
