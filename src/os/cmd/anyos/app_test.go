package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// TestTheApp uses the finished app that ANY_APP names as a person would: it
// gets a small Linux from its makers (or the file in ANY_BOOT), turns it on, sees its screen, saves a
// moment, turns it off, goes back, deletes it and quits.
func TestTheApp(t *testing.T) {
	program := os.Getenv("ANY_APP")
	if program == "" {
		t.Skip("no ANY_APP")
	}
	dir := t.TempDir()
	cmd := exec.Command(program, "-show=false", "-dir", dir)
	said, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	cmd.Env = append(os.Environ(), "HOME="+dir, "USERPROFILE="+dir) // its shared folder goes there
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = cmd.Process.Kill() }()
	hello, err := bufio.NewReader(said).ReadString('\n')
	if err != nil {
		t.Fatal(hello, err)
	}
	words := strings.Fields(hello)
	at, err := url.Parse(words[len(words)-1])
	if err != nil {
		t.Fatal(err)
	}
	jar, _ := cookiejar.New(nil)
	c := http.Client{Jar: jar, Timeout: 5 * time.Minute}
	if r, err := c.Get(at.String()); err != nil || r.StatusCode != 200 {
		t.Fatal(r, err)
	}
	defer func() {
		if b, err := os.ReadFile(filepath.Join(dir, "linux", "qemu.log")); err == nil && t.Failed() {
			t.Logf("the engine said: %s", b)
		}
	}()
	post := func(path string, body any) {
		t.Helper()
		b, _ := json.Marshal(body)
		r, err := c.Post("http://"+at.Host+"/api/"+path, "application/json", bytes.NewReader(b))
		if err != nil {
			t.Fatal(path, err)
		}
		if b, _ := io.ReadAll(r.Body); r.StatusCode != 204 {
			t.Fatal(path, r.Status, string(b))
		}
	}
	type system struct {
		State, Step, Error string
		Moments            []struct{ Live bool }
	}
	var now struct {
		Computer struct {
			Kind, Chip, Accel string
			OffForMoments     bool
		}
		Systems map[string]system
		Able    map[string][]string
		Folder  struct{ Name, Address string }
	}
	look := func() system {
		r, err := c.Get("http://" + at.Host + "/api/state")
		if err != nil {
			t.Fatal(err)
		}
		defer r.Body.Close()
		now.Systems = nil
		if err := json.NewDecoder(r.Body).Decode(&now); err != nil {
			t.Fatal(err)
		}
		return now.Systems["linux"]
	}
	until := func(state string, patience time.Duration) {
		t.Helper()
		for end := time.Now().Add(patience); ; time.Sleep(300 * time.Millisecond) {
			s := look()
			if s.State == state && s.Step == "" {
				return
			}
			if s.State == "failed" || s.Error != "" || time.Now().After(end) {
				t.Fatalf("not %s: %+v", state, s)
			}
		}
	}
	look()
	t.Logf("%+v able %v", now.Computer, now.Able)
	wanted := map[string]any{"version": "alpine", "memory": 1, "disk": 16, "cores": 2} // two, as the app itself picks
	if file := os.Getenv("ANY_BOOT"); file != "" { // without the internet
		wanted["version"], wanted["image"] = "file", file
	}
	post("linux/set-up", wanted)
	until("ready", 5*time.Minute)
	post("linux/change", map[string]any{"folder": true})
	look()
	inside := strings.Replace(now.Folder.Address, "10.0.2.2", "127.0.0.1", 1)
	put, _ := http.NewRequest("PUT", inside+"note.txt", strings.NewReader("hello"))
	if r, err := http.DefaultClient.Do(put); err != nil || r.StatusCode != 201 {
		t.Error("the shared folder: ", now.Folder, r, err)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, now.Folder.Name, "note.txt")); string(b) != "hello" {
		t.Errorf("the shared folder holds %q", b)
	}
	post("linux/start", nil)
	until("on", time.Minute)
	key := ""
	for _, k := range jar.Cookies(at) {
		key = k.Name + "=" + k.Value
	}
	if s := screen(t, at.Host, key); !strings.Contains(s, "RFB 003.") {
		t.Errorf("no screen: %q", s)
	}
	time.Sleep(25 * time.Second)
	live := !now.Computer.OffForMoments
	if live {
		post("linux/keep", map[string]any{"name": "while on"})
	}
	post("linux/pause", nil)
	until("paused", 10*time.Second)
	post("linux/start", nil)
	until("on", 10*time.Second)
	post("linux/off", nil)
	until("ready", 90*time.Second)
	if !live {
		post("linux/keep", map[string]any{"name": "while off"})
	}
	post("linux/go-back", map[string]any{"at": 0})
	if live {
		until("on", time.Minute)
		post("linux/off", nil)
	}
	until("ready", 90*time.Second)
	post("linux/remove", nil)
	if s := look(); s.State != "" {
		t.Errorf("still there: %+v", s)
	}
	post("computer/quit", nil)
	ended := make(chan error, 1)
	go func() { ended <- cmd.Wait() }()
	select {
	case err := <-ended:
		if err != nil {
			t.Error(err)
		}
	case <-time.After(time.Minute):
		t.Error("it did not quit")
	}
}

// screen asks for a running system's screen and gives back its first words.
func screen(t *testing.T, host, key string) string {
	conn, err := net.Dial("tcp", host)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	fmt.Fprintf(conn, "GET /api/screen/linux HTTP/1.1\r\nHost: %s\r\nOrigin: http://%s\r\nCookie: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"+
		"Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Protocol: binary\r\n\r\n", host, host, key)
	_ = conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	all := make([]byte, 0, 2048)
	for buf := make([]byte, 1024); !bytes.Contains(all, []byte("RFB 003.")); {
		n, err := conn.Read(buf)
		all = append(all, buf[:n]...)
		if err != nil {
			break
		}
	}
	return string(all)
}
