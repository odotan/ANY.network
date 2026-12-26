// New windows open near the middle, each a step down and right from the one before,
// so that every title bar stays in reach.
function place(w) {
    if (!w.normalWindow || w.transient || w.fullScreen || !w.moveable) return;
    var a = workspace.clientArea(KWin.PlacementArea, w), n = 0, g = w.frameGeometry;
    if (g.width > a.width - 40 && g.height > a.height - 40) return;
    var list = workspace.windowList();
    for (var i = 0; i < list.length; i++) if (list[i] !== w && list[i].normalWindow && !list[i].minimized && list[i].desktops.length && list[i].desktops[0] === workspace.currentDesktop) n++;
    var off = (n * 34) % 204;
    var x = a.x + (a.width - g.width) / 2 + off, y = a.y + (a.height - g.height) / 2.6 + off;
    x = Math.max(a.x + 10, Math.min(x, a.x + a.width - g.width - 10)); y = Math.max(a.y + 10, Math.min(y, a.y + a.height - g.height - 10));
    w.frameGeometry = { x: Math.round(x), y: Math.round(y), width: g.width, height: g.height };
}
workspace.windowAdded.connect(function (w) {
    // The window manager puts it down first; then it takes its step
    var t = new QTimer(); t.singleShot = true; t.interval = 1; t.timeout.connect(function () { try { place(w); } catch (e) { print('any-place', e); } }); t.start();
});
