package server

import (
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"any.network/anyos/internal/quiet"
)

// choose opens the computer's own window for picking a file. A web page can't
// see where a file is kept, and copying one of 8 GB would be a waste.
func (s *Server) choose(w http.ResponseWriter, _ *http.Request) {
	var c *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		c = exec.Command("osascript", "-e", `POSIX path of (choose file with prompt "Choose the system's file (.iso, .img or .qcow2)")`)
	case "windows":
		c = exec.Command("powershell", "-NoProfile", "-STA", "-Command", `[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='A system (*.iso, *.img, *.qcow2)|*.iso;*.img;*.qcow2'; $top=New-Object System.Windows.Forms.Form -Property @{TopMost=$true}; if($d.ShowDialog($top) -eq 'OK'){$d.FileName}`)
	default:
		c = exec.Command("zenity", "--file-selection", "--file-filter=*.iso *.img *.qcow2")
	}
	out, _ := quiet.It(c).Output() // an empty answer means that the person closed the window
	file := map[string]any{}
	if p := strings.TrimSpace(string(out)); p != "" {
		if st, err := os.Stat(p); err == nil && !st.IsDir() {
			file = map[string]any{"path": p, "name": filepath.Base(p), "bytes": st.Size()}
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(file)
}
