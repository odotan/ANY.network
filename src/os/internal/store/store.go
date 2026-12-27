// Package store keeps each system in a folder of its own: its settings, its
// disk and its firmware's memory.
package store

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
)

type Moment struct {
	Tag    string `json:"tag"`
	Name   string `json:"name"`
	At     int64  `json:"at"`   // ms
	Live   bool   `json:"live"` // saved while it was on, with everything open
	Memory int    `json:"memory,omitempty"`
	Cores  int    `json:"cores,omitempty"`
}

type Machine struct {
	System  string   `json:"system"`
	Guest   string   `json:"guest"`
	Version string   `json:"version"`
	Memory  int      `json:"memory"` // GB
	Disk    int      `json:"disk"`   // GB, at most
	Cores   int      `json:"cores"`
	Clip    bool     `json:"clip"`
	Sound   bool     `json:"sound"`
	Folder  bool     `json:"folder"`          // shares the one folder with the computer
	Image   string   `json:"image,omitempty"` // the installer, while it is attached
	MAC     string   `json:"mac"`
	Moments []Moment `json:"moments"`
}

type Store struct{ Root string }

func (s Store) Dir(system string) string      { return filepath.Join(s.Root, system) }
func (s Store) DiskFile(system string) string { return filepath.Join(s.Dir(system), "disk.qcow2") }
func (s Store) VarsFile(system string) string { return filepath.Join(s.Dir(system), "firmware.qcow2") }
func (s Store) Images() string                { return filepath.Join(s.Root, "installers") }
func (s Store) file(system string) string     { return filepath.Join(s.Dir(system), "system.json") }

func (s Store) Load(system string) (*Machine, error) {
	b, err := os.ReadFile(s.file(system))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	m := &Machine{}
	return m, json.Unmarshal(b, m)
}

// Save writes the settings whole or not at all.
func (s Store) Save(m *Machine) error {
	if err := os.MkdirAll(s.Dir(m.System), 0o700); err != nil {
		return err
	}
	b, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.file(m.System) + ".new"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.file(m.System))
}

// Remove deletes the files this app made for a system, and nothing else.
func (s Store) Remove(system string) error {
	for _, f := range []string{s.DiskFile(system), s.VarsFile(system), s.file(system), filepath.Join(s.Dir(system), "qemu.log")} {
		if err := os.Remove(f); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
	}
	_ = os.RemoveAll(filepath.Join(s.Dir(system), "tpm"))
	_ = os.Remove(s.Dir(system)) // stays if the person put something of their own there
	return nil
}
