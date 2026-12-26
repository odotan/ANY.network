#include "apps.h"
#include <KConfigGroup>
#include <KDesktopFile>
#include <QDirIterator>
#include <QStandardPaths>

Apps *Apps::self() { static Apps *a = new Apps; return a; }
Apps::Apps()
{
    soon.setSingleShot(true); soon.setInterval(600);
    connect(&soon, &QTimer::timeout, this, [this] { read(); Q_EMIT changed(); });
    connect(&watcher, &QFileSystemWatcher::directoryChanged, &soon, qOverload<>(&QTimer::start));
    read();
}
void Apps::read()
{
    list.clear();
    const auto places = QStandardPaths::standardLocations(QStandardPaths::ApplicationsLocation);   // the person's own come first
    for (const auto &dir : places) {
        if (!QDir(dir).exists()) continue;
        watcher.addPath(dir);
        QDirIterator it(dir, {"*.desktop"}, QDir::Files, QDirIterator::Subdirectories | QDirIterator::FollowSymlinks);
        while (it.hasNext()) {
            const QString path = it.next(), id = path.mid(dir.size() + 1).chopped(8).replace('/', '-');
            if (list.contains(id)) continue;
            KDesktopFile f(path); const auto g = f.desktopGroup();
            if (!f.hasApplicationType()) continue;
            App a{id, f.readName(), f.readComment(), QStringList{f.readGenericName(), g.readEntry("Keywords", QString()), g.readEntry("Categories", QString())}.join(' ').replace(';', ' '), f.readIcon(), g.readEntry("Exec", QString()), g.readEntry("StartupWMClass", QString())};
            const auto only = g.readXdgListEntry("OnlyShowIn"), notin = g.readXdgListEntry("NotShowIn");
            const QString tryExec = g.readEntry("TryExec", QString());
            a.terminal = g.readEntry("Terminal", false);
            a.hidden = f.noDisplay() || g.readEntry("Hidden", false) || (!only.isEmpty() && !only.contains("KDE") && !only.contains("GNOME")) || notin.contains("KDE") || (!tryExec.isEmpty() && QStandardPaths::findExecutable(tryExec).isEmpty());
            list[id] = a;
        }
    }
}
QString Apps::match(const QString &w) const
{
    if (list.contains(w)) return w;
    for (const auto &a : list) if (a.wmclass.compare(w, Qt::CaseInsensitive) == 0 || a.id.compare(w, Qt::CaseInsensitive) == 0) return a.id;
    for (const auto &a : list) if (a.id.section('.', -1).compare(w, Qt::CaseInsensitive) == 0) return a.id;
    return w;
}
