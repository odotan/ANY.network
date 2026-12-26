// any-shell: shows the ANY OS desktop as the real desktop of a Linux computer.
#include "core.h"
#include "scheme.h"
#include <QGuiApplication>
#include <QIcon>
#include <QSurfaceFormat>
#include <QtWebEngineQuick/qtwebenginequickglobal.h>
#include <QCommandLineParser>
#include <QStandardPaths>

int main(int argc, char **argv)
{
    Scheme::announce();
    QSurfaceFormat f; f.setAlphaBufferSize(8); QSurfaceFormat::setDefaultFormat(f);
    QtWebEngineQuick::initialize();
    QGuiApplication app(argc, argv);
    app.setApplicationName(QStringLiteral("any-shell"));
    QGuiApplication::setDesktopFileName(QStringLiteral("any-shell"));
    app.setQuitOnLastWindowClosed(false);
    QIcon::setThemeName(QStringLiteral("breeze")); QIcon::setFallbackThemeName(QStringLiteral("Adwaita"));
    QCommandLineParser p; p.addHelpOption();
    p.addOptions({{"desktop", "Where the desktop's files are.", "folder", "/usr/share/any-os/desktop"}, {"real", "Where the real system's own files are.", "folder", "/usr/share/any-os/real"}});
    p.process(app);
    Core::self()->start(p.value("desktop"), p.value("real"));
    return app.exec();
}
