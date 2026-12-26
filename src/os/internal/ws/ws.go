// Package ws joins a page's WebSocket to a plain local connection. It knows
// just enough of RFC 6455 to carry bytes both ways.
package ws

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
)

const (
	more   = 0x0
	text   = 0x1
	data   = 0x2
	bye    = 0x8
	ping   = 0x9
	pong   = 0xA
	final  = 0x80
	masked = 0x80
	most   = 1 << 24 // no message from the page is anywhere near this
)

type writer struct {
	mu sync.Mutex
	w  io.Writer
}

func (w *writer) send(kind byte, b []byte) error {
	head := []byte{final | kind, 0}
	switch n := len(b); {
	case n < 126:
		head[1] = byte(n)
	case n < 1<<16:
		head[1] = 126
		head = binary.BigEndian.AppendUint16(head, uint16(n))
	default:
		head[1] = 127
		head = binary.BigEndian.AppendUint64(head, uint64(n))
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	_, err := (&net.Buffers{head, b}).WriteTo(w.w)
	return err
}

// read gives back one frame from the page, unmasked.
func read(r io.Reader) (kind byte, b []byte, err error) {
	var h [8]byte
	if _, err = io.ReadFull(r, h[:2]); err != nil {
		return
	}
	kind, n := h[0]&0x0f, uint64(h[1]&0x7f)
	if h[1]&masked == 0 {
		return kind, nil, errors.New("a page has to mask what it sends")
	}
	switch n {
	case 126:
		if _, err = io.ReadFull(r, h[:2]); err != nil {
			return
		}
		n = uint64(binary.BigEndian.Uint16(h[:2]))
	case 127:
		if _, err = io.ReadFull(r, h[:8]); err != nil {
			return
		}
		n = binary.BigEndian.Uint64(h[:8])
	}
	if n > most {
		return kind, nil, errors.New("too long")
	}
	var mask [4]byte
	if _, err = io.ReadFull(r, mask[:]); err != nil {
		return
	}
	b = make([]byte, n)
	if _, err = io.ReadFull(r, b); err != nil {
		return
	}
	for i := range b {
		b[i] ^= mask[i&3]
	}
	return
}

// Join answers the page's request and carries bytes until one side ends.
func Join(w http.ResponseWriter, r *http.Request, up net.Conn) {
	defer up.Close()
	key := r.Header.Get("Sec-WebSocket-Key")
	if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") || key == "" {
		http.Error(w, "this is for a WebSocket", http.StatusBadRequest)
		return
	}
	down, buf, err := http.NewResponseController(w).Hijack()
	if err != nil {
		return
	}
	defer down.Close()
	sum := sha1.Sum([]byte(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))
	answer := "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64.StdEncoding.EncodeToString(sum[:]) + "\r\n"
	if strings.Contains(r.Header.Get("Sec-WebSocket-Protocol"), "binary") {
		answer += "Sec-WebSocket-Protocol: binary\r\n"
	}
	if _, err := io.WriteString(down, answer+"\r\n"); err != nil {
		return
	}
	out := &writer{w: down}
	go func() { defer up.Close(); fromPage(buf.Reader, up, out) }()
	b := make([]byte, 64<<10)
	for {
		n, err := up.Read(b)
		if n > 0 && out.send(data, b[:n]) != nil {
			return
		}
		if err != nil {
			_ = out.send(bye, nil)
			return
		}
	}
}

func fromPage(r *bufio.Reader, up io.Writer, out *writer) {
	for {
		kind, b, err := read(r)
		if err != nil {
			return
		}
		switch kind {
		case more, text, data:
			if _, err := up.Write(b); err != nil {
				return
			}
		case ping:
			_ = out.send(pong, b)
		case bye:
			return
		}
	}
}
