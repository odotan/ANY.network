// Test only: any-poke move X Y | click [right] | down | up | key CODE... | sleep MS
#include <KWayland/Client/connection_thread.h>
#include <KWayland/Client/fakeinput.h>
#include <KWayland/Client/registry.h>
#include <QGuiApplication>
#include <QThread>
using namespace KWayland::Client;
int main(int c, char **v)
{
    QGuiApplication app(c, v); auto *t = ConnectionThread::fromApplication(&app); Registry r; r.create(t); FakeInput *f = nullptr;
    QObject::connect(&r, &Registry::fakeInputAnnounced, [&](quint32 n, quint32 ver) { f = r.createFakeInput(n, ver); });
    r.setup(); t->roundtrip(); if (!f) { qWarning("no fake input"); return 1; }
    f->authenticate("poke", "test");
    const QStringList a = app.arguments().mid(1); auto flush = [&] { t->roundtrip(); QThread::msleep(25); };
    for (int i = 0; i < a.size(); i++) {
        if (a[i] == "move") { f->requestPointerMoveAbsolute({a[i + 1].toDouble(), a[i + 2].toDouble()}); i += 2; }
        else if (a[i] == "down") f->requestPointerButtonPress(Qt::LeftButton); else if (a[i] == "up") f->requestPointerButtonRelease(Qt::LeftButton);
        else if (a[i] == "click") { const bool right = i + 1 < a.size() && a[i + 1] == "right"; if (right) i++; const auto b = right ? Qt::RightButton : Qt::LeftButton; f->requestPointerButtonPress(b); flush(); f->requestPointerButtonRelease(b); }
        else if (a[i] == "sleep") QThread::msleep(a[++i].toInt());
        else if (a[i] == "key") { QList<quint32> k; while (i + 1 < a.size() && a[i + 1][0].isDigit()) k << a[++i].toUInt(); for (auto x : k) { f->requestKeyboardKeyPress(x); flush(); } for (auto it = k.rbegin(); it != k.rend(); ++it) { f->requestKeyboardKeyRelease(*it); flush(); } }
        flush();
    }
    return 0;
}
