#include "page.h"
#include "core.h"
#include "host.h"
#include <KWayland/Client/plasmawindowmanagement.h>
#include <KWindowEffects>
#include <KWindowShadow>
#include <LayerShellQt/window.h>
#include <QGuiApplication>
#include <QClipboard>
#include <QCloseEvent>
#include <QFile>
#include <QPainter>
#include <QPainterPath>
#include <QProcess>
#include <QScreen>
#include <QUrlQuery>
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQuickItem>
#include <QQuickWebEngineProfile>
#include <QRasterWindow>
#include <QWindow>

using Layer = LayerShellQt::Window;

static const char *Look = R"(
import QtQuick
import QtWebEngine
import QtWebChannel
WebEngineView {
    id: view
    property var host
    profile: desktopProfile
    backgroundColor: "transparent"
    settings.localContentCanAccessRemoteUrls: true
    settings.javascriptCanAccessClipboard: true
    settings.javascriptCanPaste: true
    settings.playbackRequiresUserGesture: false
    settings.focusOnNavigationEnabled: true
    webChannel: WebChannel { id: wire }
    Component.onCompleted: { wire.registerObject("host", pageHost); url = pageUrl }
    onContextMenuRequested: r => r.accepted = true
    // Pages stay inside the desktop
    onNavigationRequested: r => { if (r.isMainFrame && r.url.toString().indexOf("any:") !== 0) r.reject(); else r.accept() }
    onJavaScriptConsoleMessage: (level, text, line, src) => { if (level !== WebEngineView.InfoMessageLevel) console.warn("[page]", src.split("/").pop(), line, text) }
    onRenderProcessTerminated: reload()
    function edit(what) { triggerWebAction({ undo: WebEngineView.Undo, redo: WebEngineView.Redo, cut: WebEngineView.Cut, copy: WebEngineView.Copy, paste: WebEngineView.Paste, selectAll: WebEngineView.SelectAll }[what]) }
}
)";

Page::Page(const QString &p, const QString &a, const QJsonObject &h, int n) : part(p), app(a), how(h), number(n)
{
    setColor(Qt::transparent);
    setFlag(Qt::FramelessWindowHint);
    setResizeMode(QQuickView::SizeRootObjectToView);
    auto *host = new Host(this);
    QUrlQuery q; q.addQueryItem("part", part); if (!app.isEmpty()) { q.addQueryItem("app", app); q.addQueryItem("n", QString::number(number)); }
    QUrl u(QStringLiteral("any://desktop/real/index.html")); u.setQuery(q);
    engine()->rootContext()->setContextProperty("desktopProfile", Core::self()->profile);
    engine()->rootContext()->setContextProperty("pageHost", host);
    engine()->rootContext()->setContextProperty("pageUrl", u);

    if (part == "app") {
        resize(how.value("w").toInt(720), how.value("h").toInt(480));
        setMinimumSize({how.value("minw").toInt(300), how.value("minh").toInt(220)});
        setTitle(how.value("name").toString(app));
    } else {
        layer = Layer::get(this);
        layer->setAnchors(Layer::Anchors(Layer::AnchorTop | Layer::AnchorBottom | Layer::AnchorLeft | Layer::AnchorRight));
        layer->setExclusiveZone(-1);
        layer->setScope(part == "desk" ? QStringLiteral("desktop") : QStringLiteral("dock"));   // names the window manager knows
        layer->setLayer(part == "desk" ? Layer::LayerBackground : Layer::LayerTop);
        layer->setKeyboardInteractivity(part == "desk" ? Layer::KeyboardInteractivityOnDemand : Layer::KeyboardInteractivityNone);
        layer->setCloseOnDismissed(false);
        resize(screen()->size());
        if (part == "shell") touch({});
    }
    auto *c = new QQmlComponent(engine(), this); c->setData(Look, QUrl(QStringLiteral("qrc:/page.qml")));
    auto *root = c->create(); if (!root) { qWarning() << c->errors(); return; }
    setContent(QUrl(), c, root);
    if (part != "app") show();
}

static QRegion rounded(const QVariantList &areas)
{
    QRegion out;
    for (const auto &v : areas) {
        const auto a = v.toList(); if (a.size() < 4) continue;
        const QRectF r(a[0].toDouble(), a[1].toDouble(), a[2].toDouble(), a[3].toDouble());
        const double k = a.size() > 4 ? std::min({a[4].toDouble(), r.width() / 2, r.height() / 2}) : 0;
        if (k < 1) { out += r.toRect(); continue; }
        QPainterPath p; p.addRoundedRect(r, k, k);
        out += QRegion(p.toFillPolygon().toPolygon());
    }
    return out;
}

void Page::glass(const QVariantList &areas)
{
    blur = rounded(areas);
    KWindowEffects::enableBlurBehind(this, !blur.isEmpty(), blur);
}

void Page::touch(const QVariantList &areas)
{
    // An empty mask would mean "everywhere", so nothing is one point off the screen
    QRegion r = areas.isEmpty() ? QRegion(-10, -10, 1, 1) : rounded(areas);
    setMask(r);
}

/** A soft shadow, drawn once and cut in eight pieces around the window. */
void Page::shadow()
{
    const int S = 40, C = 64, D = 10;            // how far it reaches, corner size, how far it falls
    QImage img(S * 2 + C * 2 + 8, S * 2 + C * 2 + 8, QImage::Format_ARGB32_Premultiplied); img.fill(Qt::transparent);
    QPainter p(&img); p.setRenderHint(QPainter::Antialiasing); p.setPen(Qt::NoPen);
    const QRectF body(S, S, img.width() - 2 * S, img.height() - 2 * S);
    for (int i = S; i > 0; i--) { p.setBrush(QColor(8, 14, 28, std::max(1, int(5.4 * (1 - double(i) / S))))); p.drawRoundedRect(body.adjusted(-i, -i + D, i, i), 12 + i, 12 + i); }
    p.setCompositionMode(QPainter::CompositionMode_Clear); p.setBrush(Qt::black); p.drawRoundedRect(body.adjusted(.5, .5, -.5, -.5), 12, 12); p.end();
    auto cut = [&](int x, int y, int w, int h) { auto t = KWindowShadowTile::Ptr::create(); t->setImage(img.copy(x, y, w, h)); return t; };
    const int W = img.width(), H = img.height(), K = S + C;
    auto *sh = new KWindowShadow(this);
    sh->setTopLeftTile(cut(0, 0, K, K)); sh->setTopTile(cut(K, 0, W - 2 * K, K)); sh->setTopRightTile(cut(W - K, 0, K, K));
    sh->setLeftTile(cut(0, K, K, H - 2 * K)); sh->setRightTile(cut(W - K, K, K, H - 2 * K));
    sh->setBottomLeftTile(cut(0, H - K, K, K)); sh->setBottomTile(cut(K, H - K, W - 2 * K, K)); sh->setBottomRightTile(cut(W - K, H - K, K, K));
    sh->setPadding({S, S, S, S}); sh->setWindow(this);
    sh->create();
}

bool Page::event(QEvent *e)
{
    // The app may still have something to save, so it is asked first
    if (e->type() == QEvent::Close && part == "app" && !canClose) { e->ignore(); Q_EMIT closeAsked(); return true; }
    const bool done = QQuickView::event(e);
    if (e->type() == QEvent::Close && part == "app") deleteLater();
    if (e->type() == QEvent::Expose && isExposed() && !dressed) { dressed = true; if (part == "app") shadow(); if (!blur.isEmpty()) KWindowEffects::enableBlurBehind(this, true, blur); }
    return done;
}

Host::Host(Page *p) : QObject(p), page(p)
{
    connect(Core::self(), &Core::windowsChanged, this, &Host::windowsChanged);
    connect(Core::self(), &Core::appsChanged, this, &Host::appsChanged);
    connect(Disk::self(), &Disk::changed, this, &Host::filesChanged);
    connect(Linux::self(), &Linux::changed, this, &Host::machineChanged);
    connect(Linux::self(), &Linux::joined, this, &Host::joined);
    if (p->part == "shell") connect(Core::self(), &Core::shortcut, this, &Host::shortcut);
    connect(p, &Page::closeAsked, this, &Host::closeAsked);
}
void Host::move() { page->startSystemMove(); }
void Host::stretch(const QString &e)
{
    Qt::Edges d;
    if (e.contains('n')) d |= Qt::TopEdge; if (e.contains('s')) d |= Qt::BottomEdge; if (e.contains('w')) d |= Qt::LeftEdge; if (e.contains('e')) d |= Qt::RightEdge;
    page->startSystemResize(d);
}
void Host::focusable(bool on)
{
    if (!page->layer) return;
    page->layer->setKeyboardInteractivity(on ? Layer::KeyboardInteractivityExclusive : Layer::KeyboardInteractivityNone);
    page->update();
}
/** Nothing to see: it only holds a place. */
class Strip : public QRasterWindow
{
public:
    Strip() { QSurfaceFormat f; f.setAlphaBufferSize(8); setFormat(f); setFlag(Qt::FramelessWindowHint); }
    void paintEvent(QPaintEvent *) override { QPainter p(this); p.setCompositionMode(QPainter::CompositionMode_Source); p.fillRect(QRect(QPoint(), size()), Qt::transparent); }
};
/** Keeps a strip of the screen free, so that windows stop at the menu bar and the dock. */
void Host::reserve(const QString &side, int size)
{
    static QHash<QString, QRasterWindow *> strips;
    auto *&w = strips[side];
    if (!w) {
        w = new Strip;
        auto *l = Layer::get(w); l->setLayer(Layer::LayerBottom); l->setKeyboardInteractivity(Layer::KeyboardInteractivityNone); l->setScope(QStringLiteral("any-strip"));
        const auto along = side == "top" || side == "bottom" ? Layer::AnchorLeft | Layer::AnchorRight : Layer::AnchorTop | Layer::AnchorBottom;
        const auto edge = side == "top" ? Layer::AnchorTop : side == "bottom" ? Layer::AnchorBottom : side == "left" ? Layer::AnchorLeft : Layer::AnchorRight;
        l->setAnchors(Layer::Anchors(along | edge)); w->setMask(QRegion(-10, -10, 1, 1));
    }
    if (size <= 0) { w->hide(); return; }
    const bool flat = side == "top" || side == "bottom";
    w->resize(flat ? QSize(page->width(), size) : QSize(size, page->height()));
    Layer::get(w)->setExclusiveZone(size); w->show();
}
void Host::edit(const QString &what)
{
    QMetaObject::invokeMethod(page->rootObject(), "edit", Q_ARG(QVariant, what));
}
void Host::editOther(const QString &what)
{
    constexpr quint32 ctrl = 29, shift = 42;
    static const QHash<QString, QList<quint32>> k{{"undo", {ctrl, 44}}, {"redo", {ctrl, shift, 44}}, {"cut", {ctrl, 45}}, {"copy", {ctrl, 46}}, {"paste", {ctrl, 47}}, {"selectAll", {ctrl, 30}}, {"new", {ctrl, 49}}, {"open", {ctrl, 24}}, {"save", {ctrl, 31}}, {"print", {ctrl, 25}}, {"find", {ctrl, 33}}};
    if (k.contains(what)) Core::self()->key(k[what]);
}
void Host::self(const QString &what, const QString &arg)
{
    if (auto *w = Core::self()->windowOf(page)) Core::self()->windowDo(QString::fromLatin1(w->uuid()), what, arg);
}
void Host::openFile(const QString &path) { QProcess::startDetached(QStringLiteral("xdg-open"), {path}); }
void Host::copyText(const QString &t) { QGuiApplication::clipboard()->setText(t); }
