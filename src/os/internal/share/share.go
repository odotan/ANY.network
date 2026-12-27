// Package share lets the systems inside open one folder of the computer. It
// speaks WebDAV, which Windows, macOS and Linux know without anything added,
// and shows the same folder as a page to any browser in there.
package share

import (
	"crypto/subtle"
	"fmt"
	"html/template"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strings"

	"golang.org/x/net/webdav"
)

// Inside is what a system calls the computer that it runs on.
const Inside = "10.0.2.2"

type Folder struct {
	Dir string // on the computer
	Key string // the secret part of the address, so that only the systems that were given it can open it
	l   net.Listener
}

// Open starts sharing on this computer only, at the same port as before when it is free.
func (f *Folder) Open(port int) error {
	if err := os.MkdirAll(f.Dir, 0o755); err != nil {
		return err
	}
	l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil && port != 0 {
		l, err = net.Listen("tcp", "127.0.0.1:0")
	}
	if err != nil {
		return err
	}
	f.l = l
	go func() { _ = http.Serve(l, f.Handler()) }()
	return nil
}

func (f *Folder) Port() int { return f.l.Addr().(*net.TCPAddr).Port }

// Address is what to open in the system inside.
func (f *Folder) Address() string { return fmt.Sprintf("http://%s:%d/%s/", Inside, f.Port(), f.Key) }

func (f *Folder) Close() { _ = f.l.Close() }

func (f *Folder) Handler() http.Handler {
	root := "/" + f.Key
	dav := &webdav.Handler{Prefix: root, FileSystem: inside{webdav.Dir(f.Dir), f.Dir}, LockSystem: webdav.NewMemLS()}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// A page from the internet can't use this address: a browser says where
		// a request comes from, and what isn't from here is refused.
		if o := r.Header.Get("Origin"); o != "" && o != "http://"+r.Host {
			http.Error(w, "not from here", http.StatusForbidden)
			return
		}
		if name, _, _ := net.SplitHostPort(r.Host); name != Inside && name != "127.0.0.1" {
			http.Error(w, "wrong address", http.StatusForbidden)
			return
		}
		first, _, _ := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/")
		if subtle.ConstantTimeCompare([]byte(first), []byte(f.Key)) != 1 {
			if r.Method == "OPTIONS" { // Windows asks this at the top before it asks for the folder
				w.Header().Set("DAV", "1, 2")
				w.Header().Set("MS-Author-Via", "DAV")
				w.Header().Set("Allow", "OPTIONS, PROPFIND")
				return
			}
			http.NotFound(w, r)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if r.Method == "GET" {
			at := filepath.Join(f.Dir, filepath.FromSlash(path.Clean("/"+strings.TrimPrefix(r.URL.Path, root))))
			if st, err := os.Stat(at); err == nil && st.IsDir() && within(f.Dir, at) {
				f.page(w, r, at)
				return
			}
			// What a file holds is never run as a part of this page.
			w.Header().Set("Content-Disposition", "attachment")
		}
		dav.ServeHTTP(w, r)
	})
}

type entry struct{ Name, Link, Size string }

func (f *Folder) page(w http.ResponseWriter, r *http.Request, dir string) {
	if !strings.HasSuffix(r.URL.Path, "/") {
		http.Redirect(w, r, (&url.URL{Path: r.URL.Path + "/"}).String(), http.StatusMovedPermanently)
		return
	}
	list, err := os.ReadDir(dir)
	if err != nil {
		http.Error(w, "it can't be opened", http.StatusInternalServerError)
		return
	}
	show := struct {
		Top   bool
		Files []entry
	}{Top: r.URL.Path == "/"+f.Key+"/"}
	for _, x := range list {
		if strings.HasPrefix(x.Name(), ".") {
			continue
		}
		e := entry{Name: x.Name(), Link: (&url.URL{Path: "./" + x.Name()}).String()}
		if x.IsDir() {
			e.Link += "/"
		} else if i, err := x.Info(); err == nil {
			e.Size = size(i.Size())
		}
		show.Files = append(show.Files, e)
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-"+scriptSum+"'; connect-src 'self'")
	_ = look.Execute(w, show)
}

func size(n int64) string {
	switch {
	case n < 1000:
		return fmt.Sprintf("%d bytes", n)
	case n < 1e6:
		return fmt.Sprintf("%.0f KB", float64(n)/1e3)
	case n < 1e9:
		return fmt.Sprintf("%.1f MB", float64(n)/1e6)
	}
	return fmt.Sprintf("%.1f GB", float64(n)/1e9)
}

const script = `document.querySelector('input').onchange = async e => {
  const say = document.querySelector('#say');
  for (const f of e.target.files) {
    say.textContent = 'Putting ' + f.name + ' in…';
    const r = await fetch(encodeURIComponent(f.name), { method: 'PUT', body: f });
    if (!r.ok) { say.textContent = f.name + ' could not be put in.'; return; }
  }
  location.reload();
};`

var look = template.Must(template.New("").Parse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Shared folder</title>
<style>
:root{color-scheme:light dark;--ink:#1c2840;--back:#c8d3ea;--card:#eef2fa}
@media(prefers-color-scheme:dark){:root{--ink:#c8d3ea;--back:#1c2840;--card:#26344f}}
body{font:16px/1.5 system-ui,sans-serif;color:var(--ink);background:var(--back);max-width:42rem;margin:2rem auto;padding:0 1rem}
h1{font-size:1.5rem}a{color:inherit}ul{list-style:none;padding:0;background:var(--card);border-radius:14px;overflow:hidden}
li{display:flex;justify-content:space-between;gap:1rem;padding:.7rem 1rem;border-top:1px solid var(--back)}li:first-child{border:0}
label{display:inline-block;background:var(--ink);color:var(--back);border-radius:99px;padding:.5rem 1.1rem;cursor:pointer}input{position:absolute;opacity:0;width:1px}
input:focus-visible+span{text-decoration:underline}
</style>
<h1>Shared folder</h1>
<p>This folder is on the computer outside. What you put in here, both can open.</p>
<p><label><input type="file" multiple><span>Put files in</span></label> <span id="say" role="status"></span></p>
<ul>{{if not .Top}}<li><a href="../">Back</a></li>{{end}}{{range .Files}}<li><a href="{{.Link}}">{{.Name}}</a><span>{{.Size}}</span></li>{{else}}<li>Nothing here yet.</li>{{end}}</ul>
<script>` + script + `</script></html>`))
