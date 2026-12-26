// The heart of any-shell: which windows are open, which apps are installed, and
// the pages (parts of the desktop) that show them.
#pragma once
#include "apps.h"
#include <QHash>
#include <QIcon>
#include <QJsonArray>
#include <QJsonObject>
#include <QObject>
#include <QPointer>
#include <QTimer>

namespace KWayland::Client { class PlasmaWindowManagement; class PlasmaWindow; class FakeInput; class Registry; }
class Page;
class QQuickWebEngineProfile;

class Core : public QObject
{
    Q_OBJECT
public:
    static Core *self();
    void start(const QString &folder, const QString &real);
    QString folder, real;                 // the desktop's files, and the files only the real system has
    QQuickWebEngineProfile *profile = nullptr;

    QJsonArray windows() const;           // every window a person can see
    QJsonArray apps();                    // every installed Linux app
    void windowDo(const QString &id, const QString &what, const QString &arg);
    void launch(const QString &app, const QStringList &files = {});
    Page *openApp(const QString &id, const QJsonObject &how);
    QIcon icon(const QString &app) const;
    QString iconFile(const QString &app) const;
    KWayland::Client::PlasmaWindow *windowOf(const Page *page) const;
    void dockSpot(const QString &id, const QRect &where);
    void kwin(const QString &shortcut);   // asks the window manager for one of its own actions
    void key(const QList<quint32> &keys); // presses keys for apps that are not ours
    Page *shellPage = nullptr, *deskPage = nullptr;

Q_SIGNALS:
    void windowsChanged();
    void appsChanged();
    void shortcut(const QString &name);

private:
    void watch(KWayland::Client::PlasmaWindow *w);
    void shortcuts();
    KWayland::Client::Registry *registry = nullptr;
    KWayland::Client::PlasmaWindowManagement *management = nullptr;
    KWayland::Client::FakeInput *fake = nullptr;
    QTimer soon;
    QList<QPointer<Page>> waiting;        // our app pages whose window has not shown up yet
    QHash<QByteArray, QPointer<Page>> ours;
    int next = 1;
};
QString pictureOf(const QString &iconName);
