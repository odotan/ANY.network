// The machine under the desktop: sound, light, network, battery, power, the shell.
#pragma once
#include <QJsonObject>
#include <QJsonArray>
#include <QObject>
#include <functional>
#include <QTimer>
#include <QVariant>
class Linux : public QObject
{
    Q_OBJECT
public:
    static Linux *self();
    QJsonObject state() const { return now; }
    void set(const QString &what, const QVariant &v);
    void power(const QString &what);
    void join(const QString &name, const QString &password);
    QString run(const QString &line, const QString &folder);
Q_SIGNALS:
    void changed();
    void joined(const QString &name, const QString &wrong);
private:
    Linux();
    void read();
    void ask(const QString &program, const QStringList &args, const std::function<void(const QString &)> &then);
    void put(const QString &k, const QJsonValue &v);
    QJsonObject now;
    QTimer often;
};
