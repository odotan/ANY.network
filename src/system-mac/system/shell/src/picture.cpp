#include "picture.h"
#include <QBuffer>
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusPendingCallWatcher>
#include <QDBusPendingReply>
#include <QDBusUnixFileDescriptor>
#include <QHash>
#include <QImage>
#include <QPointer>
#include <QThread>
#include <QWebEngineUrlRequestJob>
#include <unistd.h>

static QHash<QString, QByteArray> last;       // a window in the dock keeps its last picture

static void answer(QPointer<QWebEngineUrlRequestJob> job, const QByteArray &png)
{
    if (!job) return;
    if (png.isEmpty()) { job->fail(QWebEngineUrlRequestJob::UrlNotFound); return; }
    auto *b = new QBuffer(job); b->setData(png); b->open(QIODevice::ReadOnly); job->reply("image/png", b);
}

void Picture::take(const QString &id, QWebEngineUrlRequestJob *j)
{
    QPointer<QWebEngineUrlRequestJob> job(j);
    int fd[2]; if (::pipe(fd)) { answer(job, last.value(id)); return; }
    auto m = QDBusMessage::createMethodCall("org.kde.KWin.ScreenShot2", "/org/kde/KWin/ScreenShot2", "org.kde.KWin.ScreenShot2", "CaptureWindow");
    m << id << QVariantMap{{"include-decoration", true}, {"include-shadow", false}} << QVariant::fromValue(QDBusUnixFileDescriptor(fd[1]));
    ::close(fd[1]);
    auto *w = new QDBusPendingCallWatcher(QDBusConnection::sessionBus().asyncCall(m));
    const int in = fd[0];
    QObject::connect(w, &QDBusPendingCallWatcher::finished, w, [w, job, id, in] {
        QDBusPendingReply<QVariantMap> r = *w; w->deleteLater();
        if (r.isError()) { ::close(in); answer(job, last.value(id)); return; }
        const auto v = r.value(); const int W = v["width"].toInt(), H = v["height"].toInt(), stride = v["stride"].toInt(), format = v["format"].toInt();
        auto *data = new QByteArray; auto *t = QThread::create([in, data, W, H, stride, format] {
            QByteArray raw; char buf[65536]; ssize_t n; while ((n = ::read(in, buf, sizeof buf)) > 0) raw.append(buf, n); ::close(in);
            if (raw.size() < stride * H || W < 1 || H < 1) return;
            const QImage i(reinterpret_cast<const uchar *>(raw.constData()), W, H, stride, QImage::Format(format));
            QBuffer b(data); b.open(QIODevice::WriteOnly); i.scaled(480, 480, Qt::KeepAspectRatio, Qt::SmoothTransformation).save(&b, "PNG", 60); });
        QObject::connect(t, &QThread::finished, t, [t, data, job, id] { if (!data->isEmpty()) last[id] = *data; answer(job, last.value(id)); delete data; t->deleteLater(); });
        t->start();
    });
}
