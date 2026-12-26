package server

import (
	"net/http"
	"os/exec"
	"runtime"
)

// speedUp turns on Windows's own way of reaching the chip, the Windows
// Hypervisor Platform. Windows asks the person first, and restarts after.
func (s *Server) speedUp(w http.ResponseWriter, _ *http.Request) {
	if runtime.GOOS == "windows" {
		if exec.Command("powershell", "-NoProfile", "-Command", `Start-Process dism.exe -Verb RunAs -ArgumentList '/online','/enable-feature','/featurename:HypervisorPlatform','/all'`).Run() == nil {
			w.WriteHeader(http.StatusNoContent)
			return
		}
	}
	w.WriteHeader(http.StatusConflict)
	_, _ = w.Write([]byte(`{"error":"This could not be turned on from here"}`))
}
