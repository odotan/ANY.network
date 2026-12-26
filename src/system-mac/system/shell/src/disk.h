// The person's real files, given to the desktop as one list, and the few things
// one can do with them. A file is known by its place on the disk (its inode), so
// it stays the same file when it is renamed or moved.
#pragma once
#include <QFileSystemWatcher>
#include <QJsonArray>
#include <QHash>
#include <QJsonObject>
#include <QObject>
#include <QTimer>
class Disk : public QObject
{
    Q_OBJECT
public:
    static Disk *self();
    QByteArray list();                       // every file and folder a person would look for
    QJsonObject act(const QString &what, const QJsonObject &with);
    QString path(const QString &id) const { return paths.value(id); }
Q_SIGNALS:
    void changed();
private:
    Disk();
    void scan();
    void folder(const QString &path, const QString &id, int depth);
    static QString idOf(const QString &path);
    QString fixed(const QString &id) const;
    QFileSystemWatcher watcher;
    QTimer soon;
    QHash<QString, QString> paths;
    QHash<QString, QString> known;           // path of a fixed folder -> its name in the desktop
    QByteArray made;
    QJsonArray nodes;
    bool stale = true;
    int count = 0;
};
