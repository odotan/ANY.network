// New windows open near the middle, each a step down and right from the one before,
// so that every title bar stays in reach.
function place(w) {
    if (!w.normalWindow || w.transient || w.fullScreen || !w.moveable) return;
    var a = workspace.clientArea(KWin.PlacementArea, w), n = 0, g = w.frameGeometry;
    if (g.width > a.width - 40 && g.height > a.height - 40) return;
    var list = workspace.windowList();
    for (var i = 0; i < list.length; i++) if (list[i] !== w && list[i].normalWindow && !list[i].minimized && list[i].desktops.length && list[i].desktops[0] === workspace.currentDesktop) n++;
    var off = (n * 34) % 204;
    var x = a.x + (a.width - g.width) / 2 - 90 + off, y = a.y + (a.height - g.height) / 2.6 - 60 + off;
    x = Math.max(a.x + 10, Math.min(x, a.x + a.width - g.width - 10)); y = Math.max(a.y + 10, Math.min(y, a.y + a.height - g.height - 10));
    g.x = Math.round(x); g.y = Math.round(y); w.frameGeometry = g;
}
workspace.windowAdded.connect(place);
