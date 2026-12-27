package server

import (
	"crypto/rand"
	"encoding/json"
	"os"
	"path/filepath"

	"any.network/anyos/internal/share"
)

// The one folder that the systems and the computer both can open. Its address
// stays the same, so that a system finds it again the next time.
type folder struct {
	Key  string `json:"key"`
	Port int    `json:"port"`
}

// easyKey is easy to type: no letters or numbers that look alike.
func easyKey() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	for i := range b {
		b[i] = "abcdefghjkmnpqrstuvwxyz23456789a"[b[i]&31]
	}
	return string(b)
}

// lookAtFolder opens the folder while a system shares it, and closes it otherwise.
func (s *Server) lookAtFolder() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	wanted := false
	for _, m := range s.systems {
		wanted = wanted || m.Folder
	}
	if !wanted {
		if s.shared != nil {
			s.shared.Close()
			s.shared = nil
			s.tell()
		}
		return nil
	}
	if s.shared != nil {
		return nil
	}
	file := filepath.Join(s.Store.Root, "folder.json")
	was := folder{Port: 8123}
	if b, err := os.ReadFile(file); err == nil {
		_ = json.Unmarshal(b, &was)
	}
	if was.Key == "" {
		was.Key = easyKey()
	}
	if s.Folder == "" {
		home, err := os.UserHomeDir()
		if err != nil {
			return err
		}
		s.Folder = filepath.Join(home, s.Catalog.Name+" shared")
	}
	f := &share.Folder{Dir: s.Folder, Key: was.Key}
	if err := f.Open(was.Port); err != nil {
		return err
	}
	was.Port = f.Port()
	b, _ := json.Marshal(was)
	if err := os.WriteFile(file, b, 0o600); err != nil {
		f.Close()
		return err
	}
	s.shared = f
	s.tell()
	return nil
}
