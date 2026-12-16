"""The burgundy room behind the tree: walls, a mantel with candles and a gilded mirror, a window of
lights, all out of focus; and the blurred foreground garland and baubles that frame the shot."""
import math, random
import cairocffi as cairo
from util import *
from tree import sphere, GOLD, RED, CHAMPAGNE, WINE, GREEN_DARK, GREEN_MID, GREEN_LIGHT


def wall(ctx, w=W, h=H, glow=(0.5, 0.62)):
    g = cairo.LinearGradient(0, 0, 0, h)
    g.add_color_stop_rgb(0, 0.13, 0.015, 0.03)
    g.add_color_stop_rgb(0.45, 0.26, 0.03, 0.06)
    g.add_color_stop_rgb(1, 0.16, 0.02, 0.04)
    ctx.set_source(g)
    ctx.paint()
    # the lit tree warms the wall behind it
    gx, gy = glow[0] * w, glow[1] * h
    g = cairo.RadialGradient(gx, gy, 0, gx, gy, w * 0.9)
    g.add_color_stop_rgba(0, 0.55, 0.12, 0.08, 0.55)
    g.add_color_stop_rgba(0.5, 0.4, 0.06, 0.06, 0.25)
    g.add_color_stop_rgba(1, 0.2, 0.02, 0.04, 0)
    ctx.set_source(g)
    ctx.paint()


def drapes(ctx, x0, x1, y0, y1, n, seed=1, dark=0.6):
    rnd = random.Random(seed)
    wid = (x1 - x0) / n
    for i in range(n):
        x = x0 + i * wid
        g = cairo.LinearGradient(x, 0, x + wid, 0)
        k = rnd.uniform(0.7, 1.1)
        g.add_color_stop_rgba(0, 0.05, 0.0, 0.01, 0.55 * dark)
        g.add_color_stop_rgba(0.45, 0.45 * k, 0.06 * k, 0.08 * k, 0.35 * dark)
        g.add_color_stop_rgba(0.6, 0.36 * k, 0.04 * k, 0.07 * k, 0.3 * dark)
        g.add_color_stop_rgba(1, 0.05, 0.0, 0.01, 0.55 * dark)
        ctx.set_source(g)
        ctx.rectangle(x, y0, wid + 1, y1 - y0)
        ctx.fill()


def candle(ctx, x, y, w, h, lit=1.0):
    """A cream pillar candle standing at (x, y) (its base), with its flame."""
    g = cairo.LinearGradient(x - w / 2, 0, x + w / 2, 0)
    g.add_color_stop_rgb(0, 0.55, 0.42, 0.3)
    g.add_color_stop_rgb(0.35, 0.98, 0.9, 0.75)
    g.add_color_stop_rgb(0.7, 0.85, 0.72, 0.55)
    g.add_color_stop_rgb(1, 0.42, 0.3, 0.2)
    ctx.set_source(g)
    ctx.rectangle(x - w / 2, y - h, w, h)
    ctx.fill()
    # the top glows from within
    g = cairo.LinearGradient(0, y - h, 0, y - h + w * 1.2)
    g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.75 * lit)
    g.add_color_stop_rgba(1, 1, 0.85, 0.5, 0)
    ctx.set_source(g)
    ctx.rectangle(x - w / 2, y - h, w, w * 1.2)
    ctx.fill()
    flame(ctx, x, y - h - 2, w * 0.38, w * 1.25, lit)


def flame(ctx, x, y, fw, fh, lit=1.0):
    glow_dot(ctx, x, y - fh * 0.45, fh * 3.2, (1, 0.6, 0.2), 0.32 * lit)
    glow_dot(ctx, x, y - fh * 0.45, fh * 1.3, (1, 0.8, 0.45), 0.55 * lit)
    for k, col, a in ((1.0, (1, 0.62, 0.18), 0.95), (0.7, (1, 0.86, 0.5), 1), (0.38, (1, 0.98, 0.9), 1)):
        ctx.set_source_rgba(*col, a * lit)
        ctx.move_to(x, y - fh * k)
        ctx.curve_to(x + fw * k, y - fh * 0.45 * k, x + fw * 0.8 * k, y, x, y + fw * 0.15)
        ctx.curve_to(x - fw * 0.8 * k, y, x - fw * k, y - fh * 0.45 * k, x, y - fh * k)
        ctx.close_path()
        ctx.fill()
    ctx.set_source_rgba(0.25, 0.1, 0.05, 0.9)
    ctx.set_line_width(1.2)
    ctx.move_to(x, y + 2)
    ctx.line_to(x, y - fh * 0.12)
    ctx.stroke()


def gilt_frame(ctx, x, y, w, h, t=18):
    """An arched gilded mirror frame with a dim reflection."""
    def arch(inset):
        xi, yi, wi, hi = x + inset, y + inset, w - 2 * inset, h - 2 * inset
        r = wi / 2
        ctx.move_to(xi, yi + hi)
        ctx.line_to(xi, yi + r)
        ctx.arc(xi + r, yi + r, r, math.pi, 2 * math.pi)
        ctx.line_to(xi + wi, yi + hi)
        ctx.close_path()
    g = cairo.LinearGradient(x, y, x + w, y + h)
    for o, c in ((0, (0.45, 0.3, 0.08)), (0.3, (0.95, 0.78, 0.4)), (0.55, (0.6, 0.42, 0.12)), (0.8, (0.9, 0.7, 0.3)), (1, (0.4, 0.26, 0.07))):
        g.add_color_stop_rgb(o, *c)
    ctx.set_source(g)
    arch(0)
    ctx.fill()
    g = cairo.LinearGradient(x, y, x, y + h)
    g.add_color_stop_rgb(0, 0.18, 0.05, 0.05)
    g.add_color_stop_rgb(1, 0.08, 0.02, 0.02)
    ctx.set_source(g)
    arch(t)
    ctx.fill()
    # ornate crest
    ctx.set_source_rgba(0.85, 0.66, 0.3, 1)
    ctx.arc(x + w / 2, y - t * 0.3, t * 1.4, 0, 6.3)
    ctx.fill()


def pine_bough(ctx, x0, y0, x1, y1, thick, rnd, k=1.0, density=1.0):
    """A soft-focus run of pine for garlands: many needle tufts along a line."""
    n = int(math.hypot(x1 - x0, y1 - y0) / 6 * density)
    for i in range(n):
        t = rnd.random()
        x = x0 + (x1 - x0) * t + rnd.uniform(-thick, thick) * 0.6
        y = y0 + (y1 - y0) * t + rnd.uniform(-thick, thick) * 0.5
        L = rnd.uniform(0.5, 1.0) * thick
        a = rnd.uniform(0, 6.28)
        b = rnd.uniform(0.3, 1.0) * k
        col = mix(GREEN_DARK, GREEN_LIGHT, b)
        ctx.set_source_rgba(*col, 1)
        ctx.set_line_width(1.6)
        for j in range(9):
            aa = a + rnd.uniform(-0.9, 0.9)
            ll = L * rnd.uniform(0.3, 0.6)
            ctx.move_to(x, y)
            ctx.line_to(x + math.cos(aa) * ll, y + math.sin(aa) * ll)
        ctx.stroke()


def room_back(seed=3):
    """The out-of-focus room, as BGR."""
    rnd = random.Random(seed)
    s, ctx = surface()
    wall(ctx)
    drapes(ctx, 760, W, 300, H, 7, seed=4, dark=0.9)
    drapes(ctx, 0, 380, 0, 560, 4, seed=5, dark=0.6)
    # window of lights, right
    ctx.set_source_rgba(0.12, 0.03, 0.03, 1)
    ctx.rectangle(930, 470, 170, 700)
    ctx.fill()
    ctx.set_source_rgba(0.5, 0.28, 0.12, 0.8)
    for yy in range(470, 1170, 140):
        ctx.rectangle(930, yy, 170, 10)
    ctx.rectangle(1000, 470, 10, 700)
    ctx.fill()
    # mantel, left
    gilt_frame(ctx, 30, 520, 250, 470)
    ctx.set_source_rgb(0.16, 0.05, 0.035)
    ctx.rectangle(-20, 1010, 400, 40)
    ctx.fill()
    g = cairo.LinearGradient(0, 1050, 0, 1500)
    g.add_color_stop_rgb(0, 0.2, 0.07, 0.05)
    g.add_color_stop_rgb(1, 0.08, 0.02, 0.02)
    ctx.set_source(g)
    ctx.rectangle(-20, 1050, 380, 500)
    ctx.fill()
    # firebox glow
    g = cairo.RadialGradient(170, 1380, 10, 170, 1380, 220)
    g.add_color_stop_rgba(0, 1, 0.6, 0.2, 0.9)
    g.add_color_stop_rgba(0.4, 0.8, 0.3, 0.08, 0.6)
    g.add_color_stop_rgba(1, 0.3, 0.05, 0.02, 0)
    ctx.set_source(g)
    ctx.rectangle(40, 1170, 260, 330)
    ctx.fill()
    # candles on the mantel
    for (x, hh, ww) in ((40, 150, 26), (88, 100, 30), (232, 120, 28), (290, 190, 26), (330, 90, 30)):
        candle(ctx, x, 1010, ww, hh)
    # garland along the mantel
    pine_bough(ctx, -20, 1000, 380, 1005, 36, rnd, 0.8, 1.6)
    for i in range(14):
        x = rnd.uniform(0, 370)
        sphere(ctx, x, 1000 + rnd.uniform(-14, 18), rnd.uniform(9, 16), rnd.choice([RED, GOLD, WINE]), 0.8, seed=i)
    img = to_np(s)[..., :3]
    img = blur(img, 13)
    # bokeh of every light in the room
    b, bctx = surface()
    for (x, y, r) in ((40, 840, 30), (88, 890, 26), (232, 870, 28), (290, 800, 32), (330, 900, 24)):
        bokeh(bctx, x, y, r, (1, 0.72, 0.35), 0.55)
    for i in range(46):
        x = rnd.uniform(935, 1090)
        y = rnd.uniform(480, 1160)
        bokeh(bctx, x, y, rnd.uniform(9, 22), rnd.choice([(1, 0.7, 0.35), (1, 0.82, 0.5), (1, 0.6, 0.3)]), rnd.uniform(0.25, 0.6))
    for i in range(30):
        x = rnd.uniform(0, 380)
        y = rnd.uniform(960, 1040)
        bokeh(bctx, x, y, rnd.uniform(6, 14), (1, 0.75, 0.4), rnd.uniform(0.3, 0.7))
    bk = to_np(b)[..., :3]
    img = cv2.add(img, bk)
    return img


def foreground(seed=11):
    """Blurred garland in the top corners and baubles at the foot, as premultiplied BGRA layers."""
    rnd = random.Random(seed)
    s, ctx = surface()
    # top-left and top-right swags of pine
    for (x0, y0, x1, y1) in ((-60, 60, 300, -40), (-40, 180, 150, -20), (780, -30, 1140, 110), (920, -20, 1120, 220)):
        pine_bough(ctx, x0, y0, x1, y1, 70, rnd, 0.55, 2.2)
    # bronze leaves and hanging baubles
    for (x, y, r, c) in ((95, 205, 34, CHAMPAGNE), (40, 110, 26, RED), (190, 80, 22, GOLD), (1005, 215, 30, RED), (930, 120, 24, GOLD), (1060, 90, 22, WINE)):
        ctx.set_source_rgba(0.6, 0.45, 0.2, 0.9)
        ctx.set_line_width(2)
        ctx.move_to(x, y - r - 8)
        ctx.line_to(x, y - r - 60)
        ctx.stroke()
        sphere(ctx, x, y, r, c, 0.85, glitter=True, seed=int(x))
    top = blur(to_np(s), 4.5)
    s2, c2 = surface()
    # big gold bauble bottom right, berries bottom left
    sphere(c2, 1010, 1800, 120, CHAMPAGNE, 0.9, glitter=True, seed=99)
    for i in range(22):
        x = rnd.uniform(-20, 170)
        y = rnd.uniform(1720, 1960)
        sphere(c2, x, y, rnd.uniform(14, 26), RED, 0.75, seed=i + 40)
    pine_bough(c2, -60, 1880, 220, 1760, 80, rnd, 0.5, 1.5)
    bot = blur(to_np(s2), 7)
    return top, bot
