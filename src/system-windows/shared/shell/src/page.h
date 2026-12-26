// One part of the desktop on screen: the desk (wallpaper and files), the shell
// (menu bar, dock and everything that opens over them) or one app's window.
#pragma once
#include <QJsonObject>
#include <QQuickView>

namespace LayerShellQt { class Window; }

class Page : public QQuickView
{
    Q_OBJECT
public:
    explicit Page(const QString &part, const QString &app = {}, const QJsonObject &how = {}, int number = 0);
    QString appId() const { return "any-" + app; }
    const QString part, app;
    const QJsonObject how;
    const int number;
    LayerShellQt::Window *layer = nullptr;
    bool canClose = false;
    void glass(const QVariantList &areas);   // where the window manager blurs what is behind
    void touch(const QVariantList &areas);   // where the pointer belongs to us; elsewhere it goes through
    void shadow();

Q_SIGNALS:
    void closeAsked();

protected:
    bool event(QEvent *e) override;

private:
    QRegion blur;
    bool dressed = false;
};
