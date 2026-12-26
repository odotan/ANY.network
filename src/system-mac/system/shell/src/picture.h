// A live picture of a window, from the window manager, for the dock and the switcher.
#pragma once
#include <QString>
class QWebEngineUrlRequestJob;
namespace Picture { void take(const QString &id, QWebEngineUrlRequestJob *job); }
