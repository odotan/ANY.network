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
           {"memory", mem * 1024}, {"kernel", QSysInfo::kernelVersion()}, {"base", QSysInfo::prettyProductName()}, {"computer", board}, {"arch", QSysInfo::currentCpuArchitecture()}};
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
    ask("nmcli", {"-t", "-f", "ACTIVE,SSID,SIGNAL", "device", "wifi", "list", "--rescan", "no"}, [this](const QString &t) {
        QJsonArray list; QStringList seen;
        for (const auto &l : t.split('\n', Qt::SkipEmptyParts)) { const auto p = l.split(':'); if (p.size() < 3 || p[1].isEmpty() || seen.contains(p[1])) continue; seen << p[1]; list.append(QJsonObject{{"name", p[1]}, {"on", p[0] == "yes"}, {"signal", p[2].toInt()}}); }
        put("networks", list); });
}
void Linux::set(const QString &what, const QVariant &v)
{
    if (what == "volume") QProcess::startDetached("wpctl", {"set-volume", "@DEFAULT_AUDIO_SINK@", QString::number(v.toDouble() / 100, 'f', 2)});
    else if (what == "wifi") QProcess::startDetached("nmcli", {"radio", "wifi", v.toBool() ? "on" : "off"});
    else if (what == "bluetooth") QProcess::startDetached("rfkill", {v.toBool() ? "unblock" : "block", "bluetooth"});
    else if (what == "brightness" && now.contains("lamp")) {
        const QString lamp = now["lamp"].toString(); const double max = text("/sys/class/backlight/" + lamp + "/max_brightness").toDouble();
        auto m = QDBusMessage::createMethodCall("org.freedesktop.login1", "/org/freedesktop/login1/session/auto", "org.freedesktop.login1.Session", "SetBrightness");
        m << "backlight" << lamp << quint32(std::max(1., max * v.toDouble() / 100)); QDBusConnection::systemBus().asyncCall(m);
    }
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
