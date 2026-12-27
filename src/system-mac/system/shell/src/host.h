// What a page may ask of the system. In the page it is called host.
#pragma once
#include "core.h"
#include "disk.h"
#include "linux.h"
#include "page.h"
#include <QImage>
#include <QJsonDocument>
#include <QPixmap>

class Host : public QObject
{
    Q_OBJECT
    Q_PROPERTY(QString windows READ windows NOTIFY windowsChanged)
    Q_PROPERTY(QString apps READ apps NOTIFY appsChanged)
    Q_PROPERTY(QString machine READ machine NOTIFY machineChanged)
    Q_PROPERTY(QString how READ how CONSTANT)
public:
    explicit Host(Page *p);
    QString windows() const { return QJsonDocument(Core::self()->windows()).toJson(QJsonDocument::Compact); }
    QString apps() const { return QJsonDocument(Core::self()->apps()).toJson(QJsonDocument::Compact); }
    QString machine() const { return QJsonDocument(Linux::self()->state()).toJson(QJsonDocument::Compact); }
    QString how() const { return QJsonDocument(page->how).toJson(QJsonDocument::Compact); }

public Q_SLOTS:
    // this window
    void glass(const QVariantList &a) { page->glass(a); }
    void touch(const QVariantList &a) { page->touch(a); }
    void move();
    void stretch(const QString &edge);
    void size(int w, int h) { page->resize(w, h); }
    void least(int w, int h) { page->setMinimumSize({w, h}); }
    void title(const QString &t) { page->setTitle(t); }
    void icon(const QString &png) { page->setIcon(QPixmap::fromImage(QImage::fromData(QByteArray::fromBase64(png.section(',', 1).toLatin1())))); }
    void close() { page->canClose = true; page->close(); }
    void focusable(bool on);
    void reserve(const QString &side, int size);
    void edit(const QString &what);
    // other windows and apps
    void windowDo(const QString &id, const QString &what, const QString &arg) { Core::self()->windowDo(id, what, arg); }
    void self(const QString &what, const QString &arg);
    void dockSpot(const QString &id, int x, int y, int w, int h) { Core::self()->dockSpot(id, {x, y, w, h}); }
    void openApp(const QString &id, const QString &json) { Core::self()->openApp(id, QJsonDocument::fromJson(json.toUtf8()).object()); }
    void launch(const QString &id, const QStringList &files) { Core::self()->launch(id, files); }
    void openFile(const QString &path);
    void kwin(const QString &name) { Core::self()->kwin(name); }
    void editOther(const QString &what);
    // the machine
    void set(const QString &what, const QVariant &value) { Linux::self()->set(what, value); }
    void power(const QString &what) { Linux::self()->power(what); }
    void join(const QString &name, const QString &password) { Linux::self()->join(name, password); }
    void copyText(const QString &text);
    QString run(const QString &line, const QString &folder) { return Linux::self()->run(line, folder); }

Q_SIGNALS:
    void windowsChanged();
    void appsChanged();
    void machineChanged();
    void joined(const QString &name, const QString &wrong);
    void filesChanged();
    void shortcut(const QString &name);
    void closeAsked();

private:
    Page *page;
};
