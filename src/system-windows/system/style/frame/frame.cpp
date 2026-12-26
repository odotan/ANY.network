// The frame around windows of Linux and Windows programs in this style, so that they look
// like ours: the app's icon and name at the left, Minimize, Maximize and Close at the right.
#include <KDecoration3/DecoratedWindow>
#include <KDecoration3/Decoration>
#include <KDecoration3/DecorationButton>
#include <KDecoration3/DecorationShadow>
#include <KPluginFactory>
#include <QIcon>
#include <QPainter>
#include <QPainterPath>
using namespace KDecoration3;

// The same numbers as css/start.css
static constexpr qreal Bar = 35, Round = 9, Wide = 46;

static bool isDark(const DecoratedWindow *w) { return w->palette().color(QPalette::Window).lightness() < 128; }

class Key : public DecorationButton
{
    Q_OBJECT
public:
    Key(DecorationButtonType t, Decoration *d) : DecorationButton(t, d, d) { }
    void paint(QPainter *p, const QRectF &) override
    {
        const auto *w = decoration()->window(); const bool shut = type() == DecorationButtonType::Close, dark = isDark(w), on = isHovered() && isEnabled();
        p->save(); p->setRenderHint(QPainter::Antialiasing);
        if (on) {
            QColor c = shut ? QColor("#d13b34") : dark ? QColor(255, 255, 255, isPressed() ? 20 : 30) : QColor(20, 28, 40, isPressed() ? 32 : 20);
            if (shut && isPressed()) c = c.darker(115);
            p->setPen(Qt::NoPen); p->setBrush(c); p->drawRect(geometry());
        }
        QColor ink = shut && on ? QColor(Qt::white) : w->palette().color(QPalette::WindowText);
        if (!isEnabled()) ink.setAlphaF(.3); else if (!w->isActive() && !on) ink.setAlphaF(.55);
        p->setPen(QPen(ink, 1.1, Qt::SolidLine, Qt::RoundCap, Qt::RoundJoin)); p->setBrush(Qt::NoBrush);
        const QPointF m = geometry().center(); const qreal k = 4.6;
        if (shut) { p->drawLine(m - QPointF(k, k), m + QPointF(k, k)); p->drawLine(m + QPointF(-k, k), m + QPointF(k, -k)); }
        else if (type() == DecorationButtonType::Minimize) p->drawLine(m - QPointF(k, 0), m + QPointF(k, 0));
        else if (w->isMaximized()) { p->drawRoundedRect(QRectF(m.x() - k, m.y() - k + 2, 7.4, 7.4), 1, 1); p->drawPolyline(QPolygonF{{m.x() - k + 2, m.y() - k + 2}, {m.x() - k + 2, m.y() - k}, {m.x() + k, m.y() - k}, {m.x() + k, m.y() + k - 2}, {m.x() + k - 2, m.y() + k - 2}}); }
        else p->drawRoundedRect(QRectF(m.x() - k, m.y() - k, 2 * k, 2 * k), 1, 1);
        p->restore();
    }
};

class Frame : public Decoration
{
    Q_OBJECT
public:
    explicit Frame(QObject *parent = nullptr, const QVariantList &args = {}) : Decoration(parent, args) { }
    bool init() override
    {
        auto *w = window();
        for (auto t : {DecorationButtonType::Minimize, DecorationButtonType::Maximize, DecorationButtonType::Close}) {
            auto *k = new Key(t, this); keys << k;
            connect(k, &DecorationButton::hoveredChanged, this, [this] { update(titleBar()); });
            connect(k, &DecorationButton::pressedChanged, this, [this] { update(titleBar()); });
        }
        connect(keys[0], &DecorationButton::clicked, this, [this] { requestMinimize(); });
        connect(keys[1], &DecorationButton::clicked, this, [this](Qt::MouseButton b) { requestToggleMaximization(b); });
        connect(keys[2], &DecorationButton::clicked, this, [this] { requestClose(); });
        auto may = [this, w] { keys[0]->setEnabled(w->isMinimizeable()); keys[1]->setEnabled(w->isMaximizeable()); keys[2]->setEnabled(w->isCloseable()); update(titleBar()); };
        connect(w, &DecoratedWindow::minimizeableChanged, this, may); connect(w, &DecoratedWindow::maximizeableChanged, this, may); connect(w, &DecoratedWindow::closeableChanged, this, may); may();
        keys[1]->setAcceptedButtons(Qt::LeftButton | Qt::RightButton | Qt::MiddleButton);
        connect(w, &DecoratedWindow::activeChanged, this, [this] { shade(); update(); });
        connect(w, &DecoratedWindow::captionChanged, this, [this] { update(titleBar()); });
        connect(w, &DecoratedWindow::iconChanged, this, [this] { update(titleBar()); });
        connect(w, &DecoratedWindow::paletteChanged, this, [this] { update(); });
        connect(w, &DecoratedWindow::widthChanged, this, &Frame::lay);
        connect(w, &DecoratedWindow::maximizedChanged, this, &Frame::lay);
        lay(); shade();
        return true;
    }
    void paint(QPainter *p, const QRectF &area) override
    {
        const auto *w = window(); const bool dark = isDark(w); QColor c = w->palette().color(QPalette::Window);
        if (!w->isActive()) c = dark ? c.darker(108) : c.darker(102);
        p->save(); p->setRenderHint(QPainter::Antialiasing); p->setPen(Qt::NoPen); p->setBrush(c); p->drawRect(QRectF(0, 0, size().width(), Bar));
        const QIcon icon = w->icon(); qreal x = 12;
        if (!icon.isNull()) { icon.paint(p, QRect(11, int((Bar - 16) / 2), 16, 16)); x = 37; }
        QFont f(QStringLiteral("Inter")); f.setPixelSize(13); p->setFont(f);
        QColor ink = w->palette().color(QPalette::WindowText); ink.setAlphaF(w->isActive() ? 1 : .55); p->setPen(ink);
        const QRectF room(x, 0, size().width() - x - 3 * Wide - 10, Bar);
        if (room.width() > 20) p->drawText(room, Qt::AlignVCenter | Qt::AlignLeft, p->fontMetrics().elidedText(w->caption(), Qt::ElideRight, int(room.width())));
        p->restore();
        for (auto *k : keys) k->paint(p, area);
    }
private:
    void lay()
    {
        const bool big = window()->isMaximized(); const qreal W = window()->width();
        setState([big](DecorationState *s) { s->setBorders(QMarginsF(0, Bar, 0, 0)); s->setBorderRadius(BorderRadius(big ? 0 : Round)); s->setBorderOutline(big ? BorderOutline() : BorderOutline(.6, QColor(20, 28, 40, 70), BorderRadius(Round))); });
        setResizeOnlyBorders(big ? QMarginsF() : QMarginsF(7, 0, 7, 7));
        setTitleBar(QRectF(0, 0, W, Bar));
        for (int i = 0; i < keys.size(); i++) keys[i]->setGeometry(QRectF(W - (keys.size() - i) * Wide, 0, Wide, Bar - 1));
        update();
    }
    /** The same shadow our own windows have, deeper for the one in front. */
    void shade()
    {
        static std::shared_ptr<DecorationShadow> made[2]; const bool on = window()->isActive();
        if (!made[on]) {
            const int S = 40, C = 64, D = 10; const double deep = on ? 5.4 : 2.8;
            QImage img(S * 2 + C * 2 + 8, S * 2 + C * 2 + 8, QImage::Format_ARGB32_Premultiplied); img.fill(Qt::transparent);
            QPainter p(&img); p.setRenderHint(QPainter::Antialiasing); p.setPen(Qt::NoPen); const QRectF body(S, S, img.width() - 2 * S, img.height() - 2 * S);
            for (int i = S; i > 0; i--) { p.setBrush(QColor(8, 14, 28, std::max(1, int(deep * (1 - double(i) / S))))); p.drawRoundedRect(body.adjusted(-i, -i + D, i, i), Round + i, Round + i); }
            p.setCompositionMode(QPainter::CompositionMode_Clear); p.setBrush(Qt::black); p.drawRoundedRect(body.adjusted(.5, .5, -.5, -.5), Round, Round); p.end();
            made[on] = std::make_shared<DecorationShadow>(); made[on]->setPadding(QMarginsF(S, S, S, S)); made[on]->setInnerShadowRect(QRectF(S + C, S + C, 8, 8)); made[on]->setShadow(img);
        }
        setShadow(made[on]);
    }
    QList<Key *> keys;
};
K_PLUGIN_FACTORY_WITH_JSON(FrameFactory, "frame.json", registerPlugin<Frame>();)
#include "frame.moc"
