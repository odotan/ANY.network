# ANY OS

Any system on any computer. Pick Mac, Windows or Linux, and it opens in a window, on a Windows PC, with an Intel, AMD or ARM chip, an Intel Mac or an Apple Mac.

- **Mac:** real macOS on Apple computers. Apple allows it nowhere else, so a PC gets ANY OS Mac style, our own system that works like a Mac.
- **Windows:** Windows 11, from Microsoft's own file and with your own license.
- **Linux:** Ubuntu, Fedora, Debian, or any other from a file.

Built on [QEMU](https://www.qemu.org). No system's own files, keys or logos are in here. It is still being built and there is no download yet: see [CHANGELOG.md](CHANGELOG.md) for what works and [DECISIONS.md](DECISIONS.md) for what runs where and why.

## Try it from here
You need [Go](https://go.dev) 1.27 or newer and QEMU (`brew install qemu` on a Mac, `apt install qemu-system ovmf qemu-utils` on Ubuntu).

    go run ./cmd/anyos

It opens a page in your browser. Everything it makes stays in one folder on your computer, and only your computer can reach it.

## How it is laid out
- `web/catalog.json`: the one list of computers, systems, sizes, speeds and where each system comes from. The screens, the engine and the website all read it.
- `web/js/app.js` and `web/js/screens/`: the app's pages. `web/js/live-host.js` is the real computer behind them, `web/js/demo-host.js` the pretend one of the preview.
- `web/run.html`: the window of a system that is on.
- `cmd/anyos` starts the engine. `internal/computer` looks at the computer, `internal/qemu` turns a system into QEMU's arguments and talks to it, `internal/get` downloads and checks, `internal/store` keeps settings, `internal/server` answers the screens, `internal/ws` carries a screen into the page. Go's own library only.
- `web/any-os/` and `desktops/windows/`: our two desktops, Mac style and Windows style, as they run in the browser.
- `web/js/tiny.js` and `tiny-linux/`: the small Linux that runs inside the page, and how it is built.
- `sh tools/make-site.sh NEW-FOLDER` puts the preview of the app together, from `web/preview.html`; what it makes is the folder `os/preview/` of this project. The page about ANY OS is on aftpeople.net.

`go test ./...` starts every system in the list with the QEMU that is installed. On GitHub this runs on Linux, Windows, Windows on ARM, an Intel Mac and an Apple Mac.

What others made, and its licenses: [THIRD-PARTY.md](THIRD-PARTY.md).
