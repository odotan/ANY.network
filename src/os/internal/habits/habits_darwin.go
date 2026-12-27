package habits

import (
	"encoding/xml"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

func atLogin(me string, on bool) error {
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	var program strings.Builder
	if err := xml.EscapeText(&program, []byte(me)); err != nil {
		return err
	}
	return put(filepath.Join(home, "Library", "LaunchAgents", "network.any.os.plist"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>network.any.os</string>
  <key>ProgramArguments</key><array><string>`+program.String()+`</string></array>
  <key>RunAtLoad</key><true/>
</dict></plist>
`, on)
}

var percent = regexp.MustCompile(`(\d+)%`)

// Battery is how full it is, in percent, and whether the computer runs on it.
func Battery() (full int, inUse bool) {
	out, _ := exec.Command("pmset", "-g", "batt").Output()
	return battery(string(out))
}

func battery(said string) (full int, inUse bool) {
	m := percent.FindStringSubmatch(said)
	if m == nil {
		return 100, false
	}
	full, _ = strconv.Atoi(m[1])
	return full, strings.Contains(said, "'Battery Power'")
}
