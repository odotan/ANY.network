package qemu

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"sync"
	"time"
)

// Control is QEMU's command line for programs (QMP) over a local socket.
type Control struct {
	conn  net.Conn
	mu    sync.Mutex
	next  int
	wait  map[int]chan reply
	Event func(name string) // SHUTDOWN, STOP, RESUME and others
	gone  chan struct{}
}

type reply struct {
	ID     int             `json:"id"`
	Return json.RawMessage `json:"return"`
	Error  *struct{ Desc string }
	Event  string
	QMP    json.RawMessage
}

// Dial waits until QEMU listens, says hello and starts reading.
func Dial(path string, wait time.Duration, event func(string)) (*Control, error) {
	var conn net.Conn
	var err error
	for end := time.Now().Add(wait); ; time.Sleep(50 * time.Millisecond) {
		if conn, err = net.Dial("unix", path); err == nil {
			break
		}
		if time.Now().After(end) {
			return nil, err
		}
	}
	c := &Control{conn: conn, wait: map[int]chan reply{}, Event: event, gone: make(chan struct{})}
	go c.read()
	return c, c.Do("qmp_capabilities", nil, nil)
}

func (c *Control) read() {
	defer close(c.gone)
	dec := json.NewDecoder(bufio.NewReader(c.conn))
	for {
		var r reply
		if dec.Decode(&r) != nil {
			return
		}
		switch {
		case r.Event != "":
			if c.Event != nil {
				c.Event(r.Event)
			}
		case r.QMP != nil:
		default:
			c.mu.Lock()
			ch := c.wait[r.ID]
			delete(c.wait, r.ID)
			c.mu.Unlock()
			if ch != nil {
				ch <- r
			}
		}
	}
}

// Do sends one command and waits for its answer.
func (c *Control) Do(cmd string, args, into any) error {
	c.mu.Lock()
	c.next++
	id, ch := c.next, make(chan reply, 1)
	c.wait[id] = ch
	msg := map[string]any{"execute": cmd, "id": id}
	if args != nil {
		msg["arguments"] = args
	}
	err := json.NewEncoder(c.conn).Encode(msg)
	c.mu.Unlock()
	if err != nil {
		return err
	}
	select {
	case r := <-ch:
		if r.Error != nil {
			return errors.New(r.Error.Desc)
		}
		if into != nil {
			return json.Unmarshal(r.Return, into)
		}
		return nil
	case <-c.gone:
		return errors.New("the system is off")
	case <-time.After(30 * time.Second):
		return fmt.Errorf("no answer to %s", cmd)
	}
}

// Save keeps a moment of a running system: its disk, its firmware and its memory.
func (c *Control) Save(tag string) error { return c.moment("snapshot-save", tag) }

// Load goes back to one. The system waits after it, until it is told to go on.
func (c *Control) Load(tag string) error { return c.moment("snapshot-load", tag) }

func (c *Control) moment(what, tag string) error {
	job := what + "-" + tag
	if err := c.Do(what, map[string]any{"job-id": job, "tag": tag, "vmstate": "disk", "devices": []string{"disk", "vars"}}, nil); err != nil {
		return err
	}
	for {
		var jobs []struct{ ID, Status, Error string }
		if err := c.Do("query-jobs", nil, &jobs); err != nil {
			return err
		}
		for _, j := range jobs {
			if j.ID == job && j.Status == "concluded" {
				_ = c.Do("job-dismiss", map[string]any{"id": job}, nil)
				if j.Error != "" {
					return errors.New(j.Error)
				}
				return nil
			}
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func (c *Control) Close() { c.conn.Close() }
