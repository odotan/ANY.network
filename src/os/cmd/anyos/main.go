// ANY OS: Mac, Windows or Linux in a window, on any computer.
package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"

	"any.network/anyos/internal/catalog"
	"any.network/anyos/internal/computer"
	"any.network/anyos/internal/once"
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
	if address := once.Running(*dir); address != "" {
		if *show {
			open(address)
		}
		return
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
	if err := once.Keep(*dir, address); err != nil {
		log.Fatal(err)
	}
	fmt.Println(c.Name, c.Version, address)
	if *show {
		open(address)
	}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt)
	s.Quit = func() { stop <- os.Interrupt }
	go func() { log.Print(http.Serve(l, s.Handler())) }()
	<-stop
	s.Close()
	once.Forget(*dir)
}
