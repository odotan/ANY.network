// Package catalog reads the one list of systems and computers that the screens use too.
package catalog

import (
	"encoding/json"
	"fmt"
	"io/fs"
)

type Guest struct {
	Name     string      `json:"name"`
	Engine   string      `json:"engine"`   // qemu or apple
	Arch     string      `json:"arch"`     // x86_64 or arm64
	Firmware string      `json:"firmware"` // uefi, secure, opencore or apple
	TPM      bool        `json:"tpm"`
	Versions [][2]string `json:"versions"`
	Get      string      `json:"get"` // auto or file
	Memory   [2]int      `json:"memory"`
	// Needs is the memory that a version asks for when it is more than Memory[0].
	Needs map[string]int `json:"needs"`
	Disk  [2]int         `json:"disk"`
	// OffForMoments: Apple's own graphics can't be saved while they run.
	OffForMoments bool `json:"offForMoments"`
}

type Catalog struct {
	Name    string                       `json:"name"`
	Version string                       `json:"version"`
	Systems []struct{ ID, Name string }  `json:"systems"`
	Offers  map[string]map[string]string `json:"offers"`
	Guests  map[string]Guest             `json:"guests"`
}

// A Source says where a system's own makers list its file and its checksum.
// Apple has no list: its server gives the macOS that a Mac of this board and
// serial number would get.
type Source struct{ Sums, Match, Board, Serial, OS string }

func Load(files fs.FS) (c Catalog, s map[string]map[string]Source, err error) {
	for name, into := range map[string]any{"catalog.json": &c, "sources.json": &s} {
		b, e := fs.ReadFile(files, name)
		if e != nil {
			return c, s, e
		}
		if e := json.Unmarshal(b, into); e != nil {
			return c, s, fmt.Errorf("%s: %w", name, e)
		}
	}
	return c, s, nil
}

// Offer is what a kind of computer gives for a system: on a PC, "mac" is ANY OS Mac style.
func (c Catalog) Offer(kind, system string) (Guest, error) {
	g, ok := c.Guests[c.Offers[kind][system]]
	if !ok {
		return g, fmt.Errorf("there is no %q on this computer", system)
	}
	return g, nil
}

// Least is the memory that a version can't do without, in GB.
func (g Guest) Least(version string) int { return max(g.Memory[0], g.Needs[version]) }

func (g Guest) HasVersion(v string) bool {
	for _, x := range g.Versions {
		if x[0] == v {
			return true
		}
	}
	return false
}
