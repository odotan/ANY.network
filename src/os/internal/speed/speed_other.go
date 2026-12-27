//go:build !windows

package speed

import (
	"errors"
	"time"
)

var errWindows = errors.New("this is only for Windows")

func Started() time.Time       { return time.Time{} }
func Present() bool            { return false }
func Main(string, string) int  { return 1 }
func Ask(string, string) error { return errWindows }
func StartAgain() error        { return errWindows }
