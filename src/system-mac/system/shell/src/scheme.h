// any:// serves the desktop's own files, the icons of installed apps, and the
// person's files to the desktop's pages. Nothing outside the desktop can use it.
#pragma once
#include <QWebEngineUrlSchemeHandler>
class Scheme : public QWebEngineUrlSchemeHandler
{
public:
    using QWebEngineUrlSchemeHandler::QWebEngineUrlSchemeHandler;
    static void announce();
    void requestStarted(QWebEngineUrlRequestJob *job) override;
};
