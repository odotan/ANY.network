#include "scheme.h"
#include "core.h"
#include "disk.h"
#include "picture.h"
#include <QJsonDocument>
#include <QJsonObject>
#include <QUrlQuery>
#include <QBuffer>
#include <QDir>
#include <QFile>
#include <QIcon>
#include <QMimeDatabase>
#include <QPixmap>
#include <QWebEngineUrlRequestJob>
#include <QWebEngineUrlScheme>

void Scheme::announce()
{
    QWebEngineUrlScheme s("any");
    s.setSyntax(QWebEngineUrlScheme::Syntax::Host);
    s.setFlags(QWebEngineUrlScheme::SecureScheme | QWebEngineUrlScheme::LocalAccessAllowed | QWebEngineUrlScheme::CorsEnabled | QWebEngineUrlScheme::FetchApiAllowed | QWebEngineUrlScheme::ViewSourceAllowed);
    QWebEngineUrlScheme::registerScheme(s);
}

void Scheme::requestStarted(QWebEngineUrlRequestJob *job)
{
    const QUrl from = job->initiator(), u = job->requestUrl();
    if (!from.isEmpty() && from.scheme() != "any" && from.isValid()) { job->fail(QWebEngineUrlRequestJob::RequestDenied); return; }
    const QString path = u.path(QUrl::FullyDecoded);
    if (u.host() == "icon") {
        QString f = Core::self()->iconFile(path.mid(1));
        if (f.isEmpty() && Core::self()->icon(path.mid(1)).isNull()) f = pictureOf(QStringLiteral("application-x-executable"));
        if (!f.isEmpty()) { auto *file = new QFile(f, job); if (file->open(QIODevice::ReadOnly)) { job->reply(f.endsWith(".svg") ? "image/svg+xml" : "image/png", file); return; } }
        auto *b = new QBuffer(job);
        const QPixmap p = Core::self()->icon(path.mid(1)).pixmap(QSize(256, 256));
        b->open(QIODevice::ReadWrite); p.save(b, "PNG"); b->seek(0);
        job->reply("image/png", b); return;
    }
    auto say = [job](const QByteArray &type, const QByteArray &data) { auto *b = new QBuffer(job); b->setData(data); b->open(QIODevice::ReadOnly); job->setAdditionalResponseHeaders({{"Access-Control-Allow-Origin", "any://desktop"}, {"Cache-Control", "no-store"}}); job->reply(type, b); };
    if (u.host() == "window") { Picture::take(path.mid(1), job); return; }
    if (u.host() == "disk") {
        if (path == "/list") { say("application/json", Disk::self()->list()); return; }
        // What to do is in the address; long text comes as the body
        auto with = QJsonDocument::fromJson(QByteArray::fromPercentEncoding(u.query(QUrl::FullyEncoded).toUtf8())).object();
        if (auto *body = job->requestBody()) { if (!body->isOpen()) body->open(QIODevice::ReadOnly); const auto t = body->readAll(); if (!t.isEmpty()) with["data"] = QString::fromUtf8(t); }
        say("application/json", QJsonDocument(Disk::self()->act(path.mid(1), with)).toJson(QJsonDocument::Compact)); return;
    }
    QString full;
    if (u.host() == "file") {
        full = QDir::cleanPath(path);
        if (!full.startsWith(QDir::homePath() + '/')) { job->fail(QWebEngineUrlRequestJob::RequestDenied); return; }
    } else if (path == "/real/qwebchannel.js") { full = QStringLiteral(":/qtwebchannel/qwebchannel.js");
    } else {
        const bool real = path.startsWith("/real/");
        const QString base = real ? Core::self()->real : Core::self()->folder;
        full = QDir::cleanPath(base + '/' + (real ? path.mid(6) : path.mid(1)));
        if (!full.startsWith(QDir::cleanPath(base) + '/')) { job->fail(QWebEngineUrlRequestJob::RequestDenied); return; }
    }
    auto *f = new QFile(full, job);
    if (!f->open(QIODevice::ReadOnly)) { job->fail(QWebEngineUrlRequestJob::UrlNotFound); return; }
    const QByteArray ext = full.section('.', -1).toLower().toUtf8();
    QByteArray type = ext == "js" || ext == "mjs" ? "text/javascript" : ext == "css" ? "text/css" : ext == "html" && u.host() == "desktop" ? "text/html" : ext == "woff2" ? "font/woff2" : ext == "svg" ? "image/svg+xml" : QMimeDatabase().mimeTypeForFile(full).name().toUtf8();
    if (type.startsWith("text/")) type += ";charset=utf-8";
    job->setAdditionalResponseHeaders({{"Access-Control-Allow-Origin", "any://desktop"}, {"Cache-Control", "no-cache"}});
    job->reply(type, f);
}
