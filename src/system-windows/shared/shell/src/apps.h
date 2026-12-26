// The Linux apps installed on this computer, read from their .desktop files.
#pragma once
#include <QFileSystemWatcher>
#include <QMap>
#include <QObject>
#include <QTimer>
struct App { QString id, name, about, words, icon, exec, wmclass; bool hidden = false, terminal = false; };
class Apps : public QObject
{
    Q_OBJECT
public:
    static Apps *self();
    QList<App> all() const { return list.values(); }
    App get(const QString &id) const { return list.value(id); }
    QString match(const QString &windowName) const;   // the app a window belongs to, by the name the window gives
Q_SIGNALS:
    void changed();
private:
    Apps();
    void read();
    QMap<QString, App> list;
    QFileSystemWatcher watcher;
    QTimer soon;
};
