// ANY OS: Mac, Windows or Linux in a window, on any computer.
package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"

	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/computer"
	"any.network/anyos/internal/qemu"
	"any.network/anyos/internal/server"
	"any.network/anyos/internal/speed"
	"any.network/anyos/internal/store"
	"any.network/anyos/web"
)

func main() {
	if len(os.Args) == 4 && os.Args[1] == "speed" { // the app itself, asked with the administrator's rights
		os.Exit(speed.Main(os.Args[2], os.Args[3]))
	}
	home, err := os.UserConfigDir()
	if err != nil {
		log.Fatal(err)
	}
	dir := flag.String("dir", filepath.Join(home, "ANY OS"), "where the systems are kept")
	show := flag.Bool("show", true, "open the page")
	flag.Parse()
	if err := os.MkdirAll(*dir, 0o700); err != nil {
		log.Fatal(err)
	}
	c, sources, err := catalog.Load(web.Files)
	if err != nil {
		log.Fatal(err)
	}
	s := &server.Server{Catalog: c, Sources: sources, Computer: computer.Look(*dir), Store: store.Store{Root: *dir}, Tools: qemu.Beside(), Files: web.Files}
	l, address, err := s.Listen()
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(c.Name, c.Version, address)
	if *show {
		open(address)
	}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt)
	go func() { <-stop; s.Close(); os.Exit(0) }()
	log.Fatal(http.Serve(l, s.Handler()))
}

// open shows the page in the person's browser.
func open(address string) {
	switch runtime.GOOS {
	case "darwin":
		_ = exec.Command("open", address).Start()
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start()
	default:
		_ = exec.Command("xdg-open", address).Start()
	}
}
