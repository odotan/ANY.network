package ws

import (
	"bytes"
	"testing"
)

// The masked "Hello" of RFC 6455, section 5.7.
func TestReadsTheExampleOfTheStandard(t *testing.T) {
	kind, b, err := read(bytes.NewReader([]byte{0x82, 0x85, 0x37, 0xfa, 0x21, 0x3d, 0x7f, 0x9f, 0x4d, 0x51, 0x58}))
	if err != nil || kind != data || string(b) != "Hello" {
		t.Fatal(kind, b, err)
	}
}

func TestRefusesWhatIsNotMasked(t *testing.T) {
	if _, _, err := read(bytes.NewReader([]byte{0x82, 0x05, 'H', 'e', 'l', 'l', 'o'})); err == nil {
		t.Fatal("it was taken")
	}
}

func TestWritesEveryLength(t *testing.T) {
	for n, head := range map[int][]byte{5: {0x82, 5}, 300: {0x82, 126, 1, 44}, 70000: {0x82, 127, 0, 0, 0, 0, 0, 1, 0x11, 0x70}} {
		var out bytes.Buffer
		if err := (&writer{w: &out}).send(data, make([]byte, n)); err != nil || !bytes.HasPrefix(out.Bytes(), head) || out.Len() != len(head)+n {
			t.Fatal(n, out.Bytes()[:12], err)
		}
	}
}
