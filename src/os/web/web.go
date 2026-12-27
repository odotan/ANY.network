// Package web holds the app's screens, packed into the program.
package web

import "embed"

//go:embed index.html run.html catalog.json sources.json css js any-os vendor/novnc
var Files embed.FS
