#include <QTimeZone>
#include <KConfigGroup>
#include <KConfig>
#include "linux.h"
#include <QDBusConnection>
#include <QDBusInterface>
#include <QDBusMessage>
#include <QDBusPendingCall>
#include <QDir>
#include <QFile>
#include <QHostInfo>
#include <QProcess>
#include <QRegularExpression>
#include <QStandardPaths>
#include <QStorageInfo>
#include <QSysInfo>
#include <QThread>

Linux *Linux::self() { static Linux *l = new Linux; return l; }
static QString text(const QString &path) { QFile f(path); return f.open(QIODevice::ReadOnly) ? QString::fromUtf8(f.readAll()).trimmed() : QString(); }

Linux::Linux()
{
    const QString cpu = QRegularExpression("model name\\s*:\\s*(.+)").match(text("/proc/cpuinfo")).captured(1);
    const double mem = QRegularExpression("MemTotal:\\s*(\\d+)").match(text("/proc/meminfo")).captured(1).toDouble();
    const QString board = text("/sys/class/dmi/id/product_name");
    now = {{"host", QHostInfo::localHostName()}, {"user", qEnvironmentVariable("USER", "you")}, {"home", QDir::homePath()}, {"cpu", cpu.isEmpty() ? QSysInfo::currentCpuArchitecture() : cpu}, {"cores", QThread::idealThreadCount()},
           {"memory", mem * 1024}, {"kernel", QSysInfo::kernelVersion()}, {"base", QSysInfo::prettyProductName()}, {"computer", board}, {"arch", QSysInfo::currentCpuArchitecture()}, {"zone", QString::fromUtf8(QTimeZone::systemTimeZoneId())}};
    connect(&often, &QTimer::timeout, this, &Linux::read); often.start(4000); read();
}
void Linux::put(const QString &k, const QJsonValue &v) { if (now.value(k) != v) { now[k] = v; Q_EMIT changed(); } }
void Linux::ask(const QString &program, const QStringList &args, const std::function<void(const QString &)> &then)
{
    if (QStandardPaths::findExecutable(program).isEmpty()) return;
    auto *p = new QProcess(this);
    connect(p, &QProcess::finished, this, [p, then](int code) { if (!code) then(QString::fromUtf8(p->readAllStandardOutput()).trimmed()); p->deleteLater(); });
    p->start(program, args);
}
void Linux::read()
{
    const QDir power("/sys/class/power_supply");
    QJsonValue battery;
    for (const auto &d : power.entryList(QDir::Dirs | QDir::NoDotAndDotDot))
        if (text(power.filePath(d + "/type")) == "Battery" && text(power.filePath(d + "/scope")) != "Device") battery = QJsonObject{{"level", text(power.filePath(d + "/capacity")).toDouble() / 100}, {"charging", text(power.filePath(d + "/status")) != "Discharging"}};
    put("battery", battery);
    const QDir light("/sys/class/backlight");
    const auto lamps = light.entryList(QDir::Dirs | QDir::NoDotAndDotDot);
    if (!lamps.isEmpty()) { now["lamp"] = lamps.first(); const double max = text(light.filePath(lamps.first() + "/max_brightness")).toDouble(); if (max > 0) put("brightness", qRound(text(light.filePath(lamps.first() + "/brightness")).toDouble() / max * 100)); }
    const QStorageInfo disk(QDir::homePath()); put("disk", double(disk.bytesTotal())); put("free", double(qRound64(disk.bytesAvailable() / 1e8) * 1e8));
    const double avail = QRegularExpression("MemAvailable:\\s*(\\d+)").match(text("/proc/meminfo")).captured(1).toDouble() * 1024; put("memoryFree", double(qRound64(avail / 1e7) * 1e7));
    ask("wpctl", {"get-volume", "@DEFAULT_AUDIO_SINK@"}, [this](const QString &t) { put("volume", qRound(t.section(' ', 1, 1).toDouble() * 100)); put("muted", t.contains("MUTED")); });
    ask("nmcli", {"-t", "-f", "WIFI,CONNECTIVITY", "general"}, [this](const QString &t) { put("wifi", t.startsWith("enabled")); put("online", !t.contains("none")); });
    ask("nmcli", {"-t", "-f", "ACTIVE,SIGNAL,SECURITY,SSID", "device", "wifi", "list", "--rescan", "no"}, [this](const QString &t) {
        // One line a transmitter, the strongest first; a name with several is listed once. nmcli puts \ before : and \ in names
        QJsonArray list; QStringList seen; QString on; static const QRegularExpression cut("(?<!\\\\):");
        for (const auto &l : t.split('\n', Qt::SkipEmptyParts)) {
            const auto p = l.split(cut); if (p.size() < 4) continue;
            const QString name = p.mid(3).join(':').replace("\\:", ":").replace("\\\\", "\\"); if (p[0] == "yes") on = name;
            if (name.isEmpty() || seen.contains(name)) continue;
            seen << name; list.append(QJsonObject{{"name", name}, {"signal", p[1].toInt() / 25}, {"locked", !p[2].isEmpty() && p[2] != "--"}});
        }
        put("network", on); put("networks", list); });
    put("wifiStep", text("/run/any-os/wifi-step"));      // why Wi-Fi can't work yet, where the system knows
}
// Qt and KDE apps, and the overview, read their colors from kdeglobals
static void colors(bool dark)
{
    KConfig f(QStringLiteral("kdeglobals"));
    const auto rgb = [](uint c) { return QStringLiteral("%1,%2,%3").arg(c >> 16 & 255).arg(c >> 8 & 255).arg(c & 255); };
    const auto part = [&](const char *name, uint back, uint other, uint text, uint soft) {
        KConfigGroup g(&f, QStringLiteral("Colors:%1").arg(name));
        for (const auto &[k, c] : std::initializer_list<std::pair<const char *, uint>>{{"BackgroundNormal", back}, {"BackgroundAlternate", other}, {"ForegroundNormal", text}, {"ForegroundActive", text}, {"ForegroundInactive", soft}, {"DecorationFocus", 0x2f6fe4}, {"DecorationHover", 0x2f6fe4}, {"ForegroundLink", 0x2f6fe4}}) g.writeEntry(k, rgb(c), KConfig::Notify);
    };
    for (const char *n : {"Window", "Header", "Complementary", "Tooltip"}) dark ? part(n, 0x23262e, 0x2b2f38, 0xf2f4f8, 0xa0a8b6) : part(n, 0xf1f3f7, 0xe6e9ef, 0x15181e, 0x606a7a);
    dark ? part("View", 0x1b1d23, 0x20232a, 0xf2f4f8, 0xa0a8b6) : part("View", 0xffffff, 0xf6f7fa, 0x15181e, 0x606a7a);
    dark ? part("Button", 0x343843, 0x3b404c, 0xf2f4f8, 0xa0a8b6) : part("Button", 0xffffff, 0xeceff4, 0x15181e, 0x606a7a);
    part("Selection", 0x2f6fe4, 0x2f6fe4, 0xffffff, 0xdce6fb);
    KConfigGroup(&f, "Icons").writeEntry("Theme", dark ? "breeze-dark" : "breeze"); KConfigGroup(&f, "KDE").writeEntry("widgetStyle", "Breeze");
    KConfigGroup(&f, "General").writeEntry("ColorScheme", dark ? "ANYDark" : "ANYLight", KConfig::Notify); KConfigGroup(&f, "General").writeEntry("font", "Inter,10,-1,5,50,0,0,0,0,0");
    f.sync();
    auto m = QDBusMessage::createSignal("/KGlobalSettings", "org.kde.KGlobalSettings", "notifyChange"); m << 0 << 0; QDBusConnection::sessionBus().send(m);
}
void Linux::set(const QString &what, const QVariant &v)
{
    if (what == "dark") {      // Linux apps follow our light and dark
        const bool d = v.toBool();
        QProcess::startDetached("gsettings", {"set", "org.gnome.desktop.interface", "color-scheme", d ? "prefer-dark" : "prefer-light"});
        QProcess::startDetached("gsettings", {"set", "org.gnome.desktop.interface", "gtk-theme", d ? "Adwaita-dark" : "Adwaita"});
        colors(d);
    } else if (what == "volume") QProcess::startDetached("wpctl", {"set-volume", "@DEFAULT_AUDIO_SINK@", QString::number(v.toDouble() / 100, 'f', 2)});
    else if (what == "wifi") QProcess::startDetached("nmcli", {"radio", "wifi", v.toBool() ? "on" : "off"});
    else if (what == "scan") QProcess::startDetached("nmcli", {"device", "wifi", "rescan"});
    else if (what == "bluetooth") QProcess::startDetached("rfkill", {v.toBool() ? "unblock" : "block", "bluetooth"});
    else if (what == "muted") QProcess::startDetached("wpctl", {"set-mute", "@DEFAULT_AUDIO_SINK@", v.toBool() ? "1" : "0"});
    else if (what == "zone") {
        auto m = QDBusMessage::createMethodCall("org.freedesktop.timedate1", "/org/freedesktop/timedate1", "org.freedesktop.timedate1", "SetTimezone");
        m << v.toString() << false; QDBusConnection::systemBus().asyncCall(m); put("zone", v.toString());
    } else if (what == "keys") {      // the light under the keys, a step up or down
        for (const auto &d : QDir("/sys/class/leds").entryList({"*kbd_backlight"}, QDir::Dirs)) {
            const QString at = "/sys/class/leds/" + d; const double max = text(at + "/max_brightness").toDouble(), is = text(at + "/brightness").toDouble();
            auto m = QDBusMessage::createMethodCall("org.freedesktop.login1", "/org/freedesktop/login1/session/auto", "org.freedesktop.login1.Session", "SetBrightness");
            m << "leds" << d << quint32(qBound(0., is + std::max(1., max / 10) * v.toInt(), max)); QDBusConnection::systemBus().asyncCall(m);
        }
    } else if (what == "brightness" && now.contains("lamp")) {
        const QString lamp = now["lamp"].toString(); const double max = text("/sys/class/backlight/" + lamp + "/max_brightness").toDouble();
        auto m = QDBusMessage::createMethodCall("org.freedesktop.login1", "/org/freedesktop/login1/session/auto", "org.freedesktop.login1.Session", "SetBrightness");
        m << "backlight" << lamp << quint32(std::max(1., max * v.toDouble() / 100)); QDBusConnection::systemBus().asyncCall(m);
    }
}
/** Joins a Wi-Fi network; joined() says how it went, with no words when it worked. */
void Linux::join(const QString &name, const QString &password)
{
    auto *p = new QProcess(this); QStringList args{"-w", "40", "device", "wifi", "connect", name}; if (!password.isEmpty()) args << "password" << password;
    connect(p, &QProcess::finished, this, [this, p, name](int code) { Q_EMIT joined(name, code ? QString::fromUtf8(p->readAllStandardError() + p->readAllStandardOutput()).trimmed().left(300) : QString()); p->deleteLater(); read(); });
    connect(p, &QProcess::errorOccurred, this, [this, name](QProcess::ProcessError e) { if (e == QProcess::FailedToStart) Q_EMIT joined(name, "NetworkManager is missing"); });
    p->start("nmcli", args);
}
void Linux::power(const QString &what)
{
    const QHash<QString, QString> m{{"sleep", "Suspend"}, {"restart", "Reboot"}, {"off", "PowerOff"}};
    if (m.contains(what)) { auto c = QDBusMessage::createMethodCall("org.freedesktop.login1", "/org/freedesktop/login1", "org.freedesktop.login1.Manager", m[what]); c << true; QDBusConnection::systemBus().asyncCall(c); }
    if (what == "leave") QDBusConnection::sessionBus().asyncCall(QDBusMessage::createMethodCall("org.kde.KWin", "/Session", "org.kde.KWin.Session", "quit"));
}
/** Runs one line in the person's own shell and gives back what it said. */
QString Linux::run(const QString &line, const QString &folder)
{
    QProcess p; p.setWorkingDirectory(folder.isEmpty() ? QDir::homePath() : folder); p.setProcessChannelMode(QProcess::MergedChannels);
    p.start("bash", {"-c", line}); if (!p.waitForFinished(20000)) { p.kill(); return QStringLiteral("This is taking too long here."); }
    return QString::fromUtf8(p.readAllStandardOutput().left(200000));
}
