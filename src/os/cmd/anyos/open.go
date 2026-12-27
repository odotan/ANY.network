package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// A browser that can show a page as a window of its own, without tabs or an
// address. Windows always has Edge.
func windows() (all []string) {
	switch runtime.GOOS {
	case "windows":
		for _, root := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LocalAppData")} {
			all = append(all, filepath.Join(root, `Microsoft\Edge\Application\msedge.exe`), filepath.Join(root, `Google\Chrome\Application\chrome.exe`))
		}
	case "darwin":
		for _, x := range []string{"Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"} {
			all = append(all, "/Applications/"+x+".app/Contents/MacOS/"+x)
		}
	default:
		for _, x := range []string{"google-chrome", "chromium", "chromium-browser", "microsoft-edge"} {
			if p, err := exec.LookPath(x); err == nil {
				all = append(all, p)
			}
		}
	}
	return all
}

// open shows the app in a window of its own, or else in the person's browser.
func open(address string) {
	for _, p := range windows() {
		if _, err := os.Stat(p); err == nil && exec.Command(p, "--app="+address, "--window-size=1180,820").Start() == nil {
			return
		}
	}
	switch runtime.GOOS {
	case "darwin":
		_ = exec.Command("open", address).Start()
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start()
	default:
		_ = exec.Command("xdg-open", address).Start()
	}
}
