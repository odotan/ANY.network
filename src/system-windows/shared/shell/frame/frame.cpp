// The frame around windows of Linux apps, so that they look like ours: three
// lights at the left, the name in the middle, soft corners and a deep shadow.
#include <KDecoration3/DecoratedWindow>
#include <KDecoration3/Decoration>
#include <KDecoration3/DecorationButton>
#include <KDecoration3/DecorationSettings>
#include <KDecoration3/DecorationShadow>
#include <KPluginFactory>
#include <QPainter>
#include <QPainterPath>
#include <QFontDatabase>
#include <functional>
using namespace KDecoration3;

static constexpr qreal Bar = 34, Round = 12, Light = 14;

class Lamp : public DecorationButton
{
    Q_OBJECT
public:
    Lamp(DecorationButtonType t, Decoration *d, std::function<bool()> near) : DecorationButton(t, d, d), near(std::move(near)) { }
    void paint(QPainter *p, const QRectF &) override
    {
        const auto *w = decoration()->window();
        const bool lit = (w->isActive() || near()) && isEnabled();
        const bool dark = w->palette().color(QPalette::Window).lightness() < 128;
        const QColor c = !lit ? (dark ? QColor(255, 255, 255, 52) : QColor(20, 28, 40, 46)) : type() == DecorationButtonType::Close ? QColor("#f25f52") : type() == DecorationButtonType::Minimize ? QColor("#f2b62e") : QColor("#3dbb5d");
        const QRectF r(geometry().center() - QPointF(Light / 2, Light / 2), QSizeF(Light, Light));
        p->save(); p->setRenderHint(QPainter::Antialiasing);
        p->setPen(QPen(QColor(0, 0, 0, 36), .6)); p->setBrush(isPressed() ? c.darker(125) : c); p->drawEllipse(r);
        if (near() && isEnabled()) {
            p->setPen(QPen(QColor(0, 0, 0, 158), 1.5, Qt::SolidLine, Qt::RoundCap)); const QPointF m = r.center(); const qreal k = 2.6;
            if (type() == DecorationButtonType::Close) { p->drawLine(m - QPointF(k, k), m + QPointF(k, k)); p->drawLine(m + QPointF(-k, k), m + QPointF(k, -k)); }
            else if (type() == DecorationButtonType::Minimize) p->drawLine(m - QPointF(k + .6, 0), m + QPointF(k + .6, 0));
            else { p->drawLine(m - QPointF(k + .6, 0), m + QPointF(k + .6, 0)); p->drawLine(m - QPointF(0, k + .6), m + QPointF(0, k + .6)); }
        }
        p->restore();
    }
private:
    std::function<bool()> near;
};

class Frame : public Decoration
{
    Q_OBJECT
public:
    explicit Frame(QObject *parent = nullptr, const QVariantList &args = {}) : Decoration(parent, args) { }
    bool init() override
    {
        auto *w = window();
        auto near = [this] { for (auto *l : lamps) if (l->isHovered()) return true; return false; };
        for (auto t : {DecorationButtonType::Close, DecorationButtonType::Minimize, DecorationButtonType::Maximize}) {
            auto *l = new Lamp(t, this, near); lamps << l;
            connect(l, &DecorationButton::hoveredChanged, this, [this] { update(titleBar()); });
        }
        connect(lamps[0], &DecorationButton::clicked, this, [this] { requestClose(); });
        connect(lamps[1], &DecorationButton::clicked, this, [this] { requestMinimize(); });
        connect(lamps[2], &DecorationButton::clicked, this, [this](Qt::MouseButton b) { requestToggleMaximization(b); });
        lamps[0]->setEnabled(w->isCloseable()); lamps[1]->setEnabled(w->isMinimizeable()); lamps[2]->setEnabled(w->isMaximizeable());
        lamps[2]->setAcceptedButtons(Qt::LeftButton | Qt::RightButton | Qt::MiddleButton);
        connect(w, &DecoratedWindow::activeChanged, this, [this] { shade(); update(); });
        connect(w, &DecoratedWindow::captionChanged, this, [this] { update(titleBar()); });
        connect(w, &DecoratedWindow::paletteChanged, this, [this] { update(); });
        connect(w, &DecoratedWindow::widthChanged, this, &Frame::lay);
        connect(w, &DecoratedWindow::maximizedChanged, this, &Frame::lay);
        lay(); shade();
        return true;
    }
    void paint(QPainter *p, const QRectF &area) override
    {
        const auto *w = window(); const auto pal = w->palette(); const bool dark = pal.color(QPalette::Window).lightness() < 128;
        const QRectF bar(0, 0, size().width(), Bar);
        QColor c = pal.color(QPalette::Window); if (!w->isActive()) c = dark ? c.darker(108) : c.darker(102);
        p->save(); p->setRenderHint(QPainter::Antialiasing); p->setPen(Qt::NoPen); p->setBrush(c); p->drawRect(bar);
        p->setPen(QPen(dark ? QColor(255, 255, 255, 34) : QColor(255, 255, 255, 200), 1)); p->drawLine(QPointF(Round, .5), QPointF(bar.right() - Round, .5));
        QFont f(QStringLiteral("Inter")); f.setPixelSize(13); f.setWeight(QFont::DemiBold); p->setFont(f);
        QColor ink = pal.color(QPalette::WindowText); ink.setAlphaF(w->isActive() ? 1 : .55); p->setPen(ink);
        const QRectF room = bar.adjusted(84, 0, -84, 0);
        p->drawText(room, Qt::AlignCenter, p->fontMetrics().elidedText(w->caption(), Qt::ElideMiddle, int(room.width())));
        p->restore();
        for (auto *l : lamps) l->paint(p, area);
    }
private:
    void lay()
    {
        const bool big = window()->isMaximized();
        setState([big](DecorationState *s) { s->setBorders(QMarginsF(0, Bar, 0, 0)); s->setBorderRadius(BorderRadius(big ? 0 : Round)); s->setBorderOutline(big ? BorderOutline() : BorderOutline(.6, QColor(20, 28, 40, 60), BorderRadius(Round))); });
        setResizeOnlyBorders(big ? QMarginsF() : QMarginsF(7, 0, 7, 7));
        setTitleBar(QRectF(0, 0, window()->width(), Bar));
        for (int i = 0; i < lamps.size(); i++) lamps[i]->setGeometry(QRectF(14 + i * (Light + 8), (Bar - 22) / 2, 22, 22).translated(-4, 0));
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
    QList<Lamp *> lamps;
};
K_PLUGIN_FACTORY_WITH_JSON(FrameFactory, "frame.json", registerPlugin<Frame>();)
#include "frame.moc"
