#include <QHash>
#include <QDirIterator>
#include "core.h"
#include "page.h"
#include "scheme.h"
#include <KGlobalAccel>
#include <KWayland/Client/connection_thread.h>
#include <KWayland/Client/fakeinput.h>
#include <KWayland/Client/plasmawindowmanagement.h>
#include <KWayland/Client/registry.h>
#include <KWayland/Client/surface.h>
#include <QAction>
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusPendingCall>
#include <QDir>
#include <QGuiApplication>
#include <QProcess>
#include <QStandardPaths>
#include <QQuickWebEngineProfile>
#include <QWindow>

using namespace KWayland::Client;

Core *Core::self() { static Core *c = new Core; return c; }

void Core::start(const QString &f, const QString &r)
{
    folder = f; real = r;
    profile = new QQuickWebEngineProfile(this);
    profile->setStorageName(QStringLiteral("any")); profile->setOffTheRecord(false);
    profile->setPersistentCookiesPolicy(QQuickWebEngineProfile::AllowPersistentCookies);
    profile->installUrlSchemeHandler("any", new Scheme(this));

    soon.setSingleShot(true); soon.setInterval(16);
    connect(&soon, &QTimer::timeout, this, &Core::windowsChanged);

    auto *c = ConnectionThread::fromApplication(this);
    registry = new Registry(this);
    registry->create(c);
    connect(registry, &Registry::plasmaWindowManagementAnnounced, this, [this](quint32 name, quint32 v) {
        management = registry->createPlasmaWindowManagement(name, v, this);
        connect(management, &PlasmaWindowManagement::windowCreated, this, &Core::watch);
        connect(management, &PlasmaWindowManagement::activeWindowChanged, &soon, qOverload<>(&QTimer::start));
        connect(management, &PlasmaWindowManagement::stackingOrderUuidsChanged, &soon, qOverload<>(&QTimer::start));
    });
    connect(registry, &Registry::fakeInputAnnounced, this, [this](quint32 name, quint32 v) {
        fake = registry->createFakeInput(name, v, this);
        fake->authenticate(QStringLiteral("ANY OS"), QStringLiteral("Edit menu for apps that are not ours"));
    });
    registry->setup();
    c->roundtrip();
    connect(Apps::self(), &Apps::changed, this, &Core::appsChanged);
    shortcuts();

    deskPage = new Page(QStringLiteral("desk"));
    shellPage = new Page(QStringLiteral("shell"));
}

void Core::watch(PlasmaWindow *w)
{
    auto changed = [this] { soon.start(); };
    // One of our own apps: tie the window to the page inside it.
    auto tie = [this, w] {
        if (!w->appId().startsWith(QLatin1String("any-")) || ours.value(w->uuid())) return;
        for (int i = 0; i < waiting.size(); i++)
            if (waiting[i] && waiting[i]->appId() == w->appId()) { ours[w->uuid()] = waiting.takeAt(i); break; }
    };
    tie();
    connect(w, &PlasmaWindow::appIdChanged, this, tie);
    for (auto s : {&PlasmaWindow::titleChanged, &PlasmaWindow::appIdChanged, &PlasmaWindow::activeChanged, &PlasmaWindow::fullscreenChanged,
                   &PlasmaWindow::minimizedChanged, &PlasmaWindow::maximizedChanged, &PlasmaWindow::skipTaskbarChanged, &PlasmaWindow::geometryChanged,
                   &PlasmaWindow::demandsAttentionChanged})
        connect(w, s, this, changed);
    connect(w, &PlasmaWindow::unmapped, this, [this, w, changed] { ours.remove(w->uuid()); changed(); });
    changed();
}

static QString appOf(const PlasmaWindow *w)
{
    const QString id = w->appId();
    if (id.startsWith(QLatin1String("any-"))) return id.mid(4);
    return "x:" + Apps::self()->match(id);
}

QJsonArray Core::windows() const
{
    QJsonArray out;
    if (!management) return out;
    const auto order = management->stackingOrderUuids();
    for (auto *w : management->windows()) {
        if (w->skipTaskbar() || w->appId() == QLatin1String("any-shell") || w->appId().isEmpty()) continue;
        const QRect g = w->geometry();
        auto page = ours.value(w->uuid());
        out.append(QJsonObject{{"id", QString::fromLatin1(w->uuid())}, {"app", appOf(w)}, {"title", w->title()}, {"active", w->isActive()},
                               {"min", w->isMinimized()}, {"max", w->isMaximized()}, {"full", w->isFullscreen()}, {"page", page ? page->number : 0},
                               {"z", int(order.indexOf(w->uuid()))}, {"x", g.x()}, {"y", g.y()}, {"w", g.width()}, {"h", g.height()}});
    }
    return out;
}

PlasmaWindow *Core::windowOf(const Page *page) const
{
    if (management)
        for (auto *w : management->windows()) if (ours.value(w->uuid()) == page) return w;
    return nullptr;
}

void Core::windowDo(const QString &id, const QString &what, const QString &arg)
{
    if (!management) return;
    for (auto *w : management->windows()) {
        if (QString::fromLatin1(w->uuid()) != id) continue;
        if (what == "focus") { w->requestActivate(); }
        else if (what == "minimize") { if (!w->isMinimized()) w->requestToggleMinimized(); }
        else if (what == "restore") { if (w->isMinimized()) w->requestToggleMinimized(); w->requestActivate(); }
        else if (what == "close") w->requestClose();
        else if (what == "full") w->requestToggleFullscreen();
        else if (what == "zoom") w->requestToggleMaximized();
        else if (what == "kwin") { w->requestActivate(); QTimer::singleShot(40, this, [this, arg] { kwin(arg); }); }
        return;
    }
}

void Core::dockSpot(const QString &id, const QRect &where)
{
    if (!management || !shellPage) return;
    auto *s = Surface::fromWindow(shellPage);
    for (auto *w : management->windows()) if (s && QString::fromLatin1(w->uuid()) == id) w->setMinimizedGeometry(s, where);
}

QJsonArray Core::apps()
{
    QJsonArray out;
    for (const auto &a : Apps::self()->all())
        if (!a.hidden && !a.id.startsWith(QLatin1String("any-"))) out.append(QJsonObject{{"id", "x:" + a.id}, {"name", a.name}, {"about", a.about}, {"words", a.words}});
    return out;
}

// The largest picture of an icon in the icon folders. Theme engines recolor and sometimes
// draw nothing outside their own desktop, so the file itself is used.
QString pictureOf(const QString &name)
{
    static QHash<QString, QString> found; if (found.contains(name)) return found[name];
    QString best; int size = 0;
    for (const QString &base : QStandardPaths::standardLocations(QStandardPaths::GenericDataLocation)) {
        for (const char *theme : {"hicolor", "breeze", "Adwaita"}) {
            QDirIterator it(base + "/icons/" + theme, {name + ".svg", name + ".png"}, QDir::Files, QDirIterator::Subdirectories);
            while (it.hasNext()) {
                const QString f = it.next(); int n = f.contains("/scalable/") ? 512 : 0;
                if (!n) for (const auto &w : f.split('/')) if (const int v = w.section('x', 0, 0).toInt(); v > n) n = v;
                if (n > size && !f.contains("symbolic")) { size = n; best = f; }
            }
            if (size) return found[name] = best;
        }
        for (const char *end : {".svg", ".png"}) if (const QString f = base + "/pixmaps/" + name + end; QFile::exists(f)) return found[name] = f;
    }
    return found[name] = QString();
}
QString Core::iconFile(const QString &app) const
{
    const QString name = Apps::self()->get(app).icon;
    if (QDir::isAbsolutePath(name)) return name;
    return name.isEmpty() ? QString() : pictureOf(name);
}
QIcon Core::icon(const QString &app) const      // for windows that have no app file
{
    if (management) for (auto *w : management->windows()) if (w->appId() == app && !w->icon().isNull()) return w->icon();
    return QIcon();
}

void Core::launch(const QString &app, const QStringList &files)
{
    const App a = Apps::self()->get(app.startsWith("x:") ? app.mid(2) : app);
    // Exec lines carry codes such as %U; they become the files, or nothing
    QStringList out;
    for (const auto &w : QProcess::splitCommand(a.exec)) {
        if (w == "%u" || w == "%f") { if (!files.isEmpty()) out << files.first(); }
        else if (w == "%U" || w == "%F") out << files;
        else if (w.size() == 2 && w[0] == '%') continue;
        else out << w;
    }
    if (out.isEmpty()) return;
    if (a.terminal) out = QStringList{QStringLiteral("konsole"), QStringLiteral("-e")} + out;
    QProcess p; p.setProgram(out.takeFirst()); p.setArguments(out);
    p.setWorkingDirectory(QDir::homePath()); p.setStandardOutputFile(QProcess::nullDevice()); p.setStandardErrorFile(QProcess::nullDevice());
    p.startDetached();
}

Page *Core::openApp(const QString &id, const QJsonObject &how)
{
    // The window takes its name from the application at the moment it is made
    QGuiApplication::setDesktopFileName("any-" + id);
    auto *p = new Page(QStringLiteral("app"), id, how, next++);
    waiting.append(p);
    p->show();
    QGuiApplication::setDesktopFileName(QStringLiteral("any-shell"));
    return p;
}

void Core::kwin(const QString &shortcut)
{
    auto m = QDBusMessage::createMethodCall(QStringLiteral("org.kde.kglobalaccel"), QStringLiteral("/component/kwin"), QStringLiteral("org.kde.kglobalaccel.Component"), QStringLiteral("invokeShortcut"));
    m << shortcut; QDBusConnection::sessionBus().asyncCall(m);
}

void Core::key(const QList<quint32> &keys)
{
    if (!fake) return;
    for (auto k : keys) fake->requestKeyboardKeyPress(k);
    for (auto it = keys.rbegin(); it != keys.rend(); ++it) fake->requestKeyboardKeyRelease(*it);
}

void Core::shortcuts()
{
    using K = QKeyCombination; const auto cmd = Qt::META, alt = Qt::ALT, ctrl = Qt::CTRL;
    const QMap<QString, QList<K>> list{{"find", {cmd | Qt::Key_Space}}, {"apps", {K(Qt::Key_F4), K(Qt::Key_LaunchD)}}, {"lock", {cmd | ctrl | Qt::Key_Q}},
        {"notices", {cmd | alt | Qt::Key_N}}, {"controls", {cmd | alt | Qt::Key_C}}, {"dock", {cmd | alt | Qt::Key_D}}, {"force", {cmd | alt | Qt::Key_Escape}},
        {"quit", {cmd | Qt::Key_Q}}, {"hide", {cmd | Qt::Key_H}}, {"minimize", {cmd | Qt::Key_M}}, {"settings", {cmd | Qt::Key_Comma}},
        // The keys every laptop has for sound and light
        {"louder", {K(Qt::Key_VolumeUp)}}, {"quieter", {K(Qt::Key_VolumeDown)}}, {"mute", {K(Qt::Key_VolumeMute)}}, {"brighter", {K(Qt::Key_MonBrightnessUp)}}, {"dimmer", {K(Qt::Key_MonBrightnessDown)}},
        {"keysUp", {K(Qt::Key_KeyboardBrightnessUp)}}, {"keysDown", {K(Qt::Key_KeyboardBrightnessDown)}}};
    for (const auto &[name, keys] : list.asKeyValueRange()) {
        auto *a = new QAction(name, this);
        a->setObjectName("any-" + name);
        QList<QKeySequence> all; for (const K &k : keys) all << QKeySequence(k);
        KGlobalAccel::setGlobalShortcut(a, all);
        connect(a, &QAction::triggered, this, [this, name = name] { Q_EMIT shortcut(name); });
    }
}
