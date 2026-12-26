#include "disk.h"
#include <QDateTime>
#include <QDir>
#include <QDirIterator>
#include <QFile>
#include <QJsonArray>
#include <QJsonDocument>
#include <QMimeDatabase>
#include <QSaveFile>
#include <QSettings>
#include <QStandardPaths>
#include <QUrl>
#include <sys/stat.h>

Disk *Disk::self() { static Disk *d = new Disk; return d; }

static QString trashPath() { return QStandardPaths::writableLocation(QStandardPaths::GenericDataLocation) + "/Trash"; }

Disk::Disk()
{
    auto place = [this](const QString &id, QString p) { if (p.isEmpty()) return; QDir().mkpath(p); paths[id] = p; known[p] = id; };
    place("home", QDir::homePath());
    place("desktop", QStandardPaths::writableLocation(QStandardPaths::DesktopLocation));
    place("documents", QStandardPaths::writableLocation(QStandardPaths::DocumentsLocation));
    place("downloads", QStandardPaths::writableLocation(QStandardPaths::DownloadLocation));
    place("pictures", QStandardPaths::writableLocation(QStandardPaths::PicturesLocation));
    place("shared", QStandardPaths::writableLocation(QStandardPaths::PublicShareLocation));
    QDir().mkpath(trashPath() + "/info"); place("trash", trashPath() + "/files");
    soon.setSingleShot(true); soon.setInterval(250);
    connect(&watcher, &QFileSystemWatcher::directoryChanged, this, [this] { stale = true; soon.start(); });
    connect(&watcher, &QFileSystemWatcher::fileChanged, this, [this] { stale = true; soon.start(); });
    connect(&soon, &QTimer::timeout, this, &Disk::changed);
}

QString Disk::idOf(const QString &path)
{
    struct stat s; if (::lstat(QFile::encodeName(path).constData(), &s)) return {};
    return QStringLiteral("i%1.%2").arg(s.st_dev).arg(s.st_ino);
}

static QString kindOf(const QFileInfo &i)
{
    if (i.isDir()) return QStringLiteral("folder");
    static const QStringList pictures{"png", "jpg", "jpeg", "webp", "gif", "svg", "avif", "bmp"};
    if (pictures.contains(i.suffix().toLower())) return QStringLiteral("image");
    static QMimeDatabase db;
    const auto t = db.mimeTypeForFile(i, QMimeDatabase::MatchExtension);
    return t.inherits(QStringLiteral("text/plain")) || t.name() == "application/json" || (t.isDefault() && i.size() < 100000 && db.mimeTypeForFile(i).inherits(QStringLiteral("text/plain"))) ? QStringLiteral("text") : QStringLiteral("file");
}

void Disk::folder(const QString &path, const QString &id, int depth)
{
    watcher.addPath(path);
    const auto all = QDir(path).entryInfoList(QDir::AllEntries | QDir::NoDotAndDotDot, QDir::Name);
    for (const auto &i : all) {
        if (count > 12000) return;
        const QString p = i.absoluteFilePath(), fixed = known.value(p), nid = fixed.isEmpty() ? idOf(p) : fixed;
        if (nid.isEmpty()) continue;
        count++; paths[nid] = p;
        QJsonObject n{{"id", nid}, {"name", i.fileName()}, {"kind", kindOf(i)}, {"parent", id}, {"path", p}, {"size", double(i.isDir() ? 0 : i.size())}, {"changed", double(i.lastModified().toMSecsSinceEpoch())},
                      {"made", double((i.birthTime().isValid() ? i.birthTime() : i.lastModified()).toMSecsSinceEpoch())}};
        if (id == "trash") {
            QSettings info(trashPath() + "/info/" + i.fileName() + ".trashinfo", QSettings::IniFormat);
            const QString from = QUrl::fromPercentEncoding(info.value("Trash Info/Path").toString().toUtf8());
            n["from"] = known.value(QFileInfo(from).path(), idOf(QFileInfo(from).path())); n["was"] = from;
        }
        nodes.append(n);
        if (i.isDir() && !i.isSymLink() && depth < 9 && i.fileName() != "node_modules") folder(p, nid, depth + 1);
    }
}

void Disk::scan()
{
    if (!watcher.directories().isEmpty()) watcher.removePaths(watcher.directories());
    nodes = {}; count = 0;
    const double t = QDateTime::currentMSecsSinceEpoch();
    auto top = [&](const QString &id, const QString &name, const QJsonValue &parent) { nodes.append(QJsonObject{{"id", id}, {"name", name}, {"kind", "folder"}, {"parent", parent}, {"path", paths.value(id)}, {"made", t}, {"changed", t}, {"size", 0}}); };
    top("root", "This computer", QJsonValue::Null); top("home", "Home", "root"); top("trash", "Trash", "root");
    folder(paths["home"], "home", 0); folder(paths["trash"], "trash", 6);
    made = QJsonDocument(nodes).toJson(QJsonDocument::Compact); stale = false;
}
QByteArray Disk::list() { if (stale) scan(); return made; }

static bool copyAll(const QString &a, const QString &b)
{
    const QFileInfo i(a);
    if (!i.isDir() || i.isSymLink()) return QFile::copy(a, b);
    if (!QDir().mkpath(b)) return false;
    bool ok = true;
    for (const auto &k : QDir(a).entryList(QDir::AllEntries | QDir::Hidden | QDir::NoDotAndDotDot)) ok = copyAll(a + '/' + k, b + '/' + k) && ok;
    return ok;
}
/** Moving to another disk is a copy; the first one goes only when the copy is whole. */
static bool moveTo(const QString &a, const QString &b)
{
    if (QFile::exists(b)) return false;
    if (::rename(QFile::encodeName(a).constData(), QFile::encodeName(b).constData()) == 0) return true;
    if (!copyAll(a, b)) return false;
    return QFileInfo(a).isDir() && !QFileInfo(a).isSymLink() ? QDir(a).removeRecursively() : QFile::remove(a);
}

QJsonObject Disk::act(const QString &what, const QJsonObject &w)
{
    if (stale) scan();
    const QString p = paths.value(w["id"].toString()), into = paths.value(w["parent"].toString());
    const QString name = w["name"].toString().replace('/', '-');
    const QString to = into.isEmpty() ? QString() : into + '/' + name;
    bool ok = false; QString at;
    auto fits = !name.isEmpty() && name != "." && name != "..";
    if (what == "add" && !to.isEmpty() && fits && !QFile::exists(to)) {
        if (w["kind"] == "folder") ok = QDir().mkdir(to);
        else {
            QByteArray data = w["data"].toString().toUtf8();
            if (data.startsWith("data:")) data = QByteArray::fromBase64(data.mid(data.indexOf(',') + 1));
            QFile f(to); ok = f.open(QIODevice::WriteOnly) && f.write(data) == data.size();
        }
        at = to;
    } else if (what == "write" && !p.isEmpty()) {
        // Written in place, so that it stays the same file
        QFile f(p); const auto d = w["data"].toString().toUtf8(); ok = f.open(QIODevice::WriteOnly | QIODevice::Truncate) && f.write(d) == d.size(); at = p;
    } else if (what == "rename" && !p.isEmpty() && fits) { at = QFileInfo(p).path() + '/' + name; ok = moveTo(p, at);
    } else if (what == "move" && !p.isEmpty() && !to.isEmpty() && fits) { at = to; ok = moveTo(p, at);
    } else if (what == "copy" && !p.isEmpty() && !to.isEmpty() && fits && !QFile::exists(to)) { at = to; ok = copyAll(p, at);
    } else if (what == "trash" && !p.isEmpty()) { ok = QFile::moveToTrash(p, &at);
    } else if (what == "erase") {                 // empties the trash, and nothing else
        ok = true;
        for (const QString &d : {trashPath() + "/files", trashPath() + "/info"}) { QDir dir(d); for (const auto &e : dir.entryInfoList(QDir::AllEntries | QDir::Hidden | QDir::NoDotAndDotDot)) ok = (e.isDir() && !e.isSymLink() ? QDir(e.absoluteFilePath()).removeRecursively() : QFile::remove(e.absoluteFilePath())) && ok; }
    }
    if (what == "move" && ok && p.startsWith(trashPath() + "/files/")) QFile::remove(trashPath() + "/info/" + QFileInfo(p).fileName() + ".trashinfo");
    stale = true; soon.start();
    return {{"ok", ok}, {"id", ok && !at.isEmpty() ? known.value(at, idOf(at)) : QString()}, {"path", at}};
}
