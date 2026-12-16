"""The mantel scene behind the date, details and RSVP cards: a red wall, a garland of pine and holly
with lights and berries across the top, a ribbon with jingle bells, a carved fireplace with a fire on
the right, tall candles in brass at the foot on the left."""
import math, random
import numpy as np
import cv2
import cairocffi as cairo
from util import *
from tree import sphere, GOLD, RED, WINE, CHAMPAGNE, GREEN_DARK, GREEN_MID, GREEN_LIGHT, GREEN_TIP, Tree
from room import candle, flame, pine_bough
from envelope import holly

WOOD_D = (0.09, 0.045, 0.025)
WOOD_M = (0.2, 0.11, 0.06)
WOOD_L = (0.38, 0.23, 0.12)


def wallpaint(ctx):
    g = cairo.RadialGradient(430, 900, 50, 430, 900, 1250)
    g.add_color_stop_rgb(0, 0.40, 0.05, 0.08)
    g.add_color_stop_rgb(0.55, 0.27, 0.03, 0.06)
    g.add_color_stop_rgb(1, 0.12, 0.01, 0.03)
    ctx.set_source(g)
    ctx.paint()


def bevel_rect(ctx, x, y, w, h, d=10, base=WOOD_M, k=1.0):
    ctx.set_source_rgb(*shade(base, k))
    ctx.rectangle(x, y, w, h)
    ctx.fill()
    # light from the upper left: top and left edges catch it, bottom and right fall away
    for (pts, kk) in ((((x, y), (x + w, y), (x + w - d, y + d), (x + d, y + d)), 1.7),
                      (((x, y), (x + d, y + d), (x + d, y + h - d), (x, y + h)), 1.35),
                      (((x, y + h), (x + d, y + h - d), (x + w - d, y + h - d), (x + w, y + h)), 0.45),
                      (((x + w, y), (x + w, y + h), (x + w - d, y + h - d), (x + w - d, y + d)), 0.6)):
        ctx.set_source_rgb(*shade(base, k * kk))
        ctx.move_to(*pts[0])
        for p in pts[1:]:
            ctx.line_to(*p)
        ctx.close_path()
        ctx.fill()


def rosette(ctx, x, y, r, k=1.0):
    for i in range(12):
        a = i * math.pi / 6
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        g = cairo.LinearGradient(0, -r * 0.2, 0, r * 0.2)
        g.add_color_stop_rgb(0, *shade(WOOD_L, 1.2 * k))
        g.add_color_stop_rgb(1, *shade(WOOD_D, k))
        ctx.set_source(g)
        ctx.move_to(r * 0.2, 0)
        ctx.curve_to(r * 0.45, -r * 0.28, r * 0.9, -r * 0.18, r, 0)
        ctx.curve_to(r * 0.9, r * 0.18, r * 0.45, r * 0.28, r * 0.2, 0)
        ctx.fill()
        ctx.restore()
    g = cairo.RadialGradient(x - r * 0.08, y - r * 0.08, 0, x, y, r * 0.25)
    g.add_color_stop_rgb(0, *shade(WOOD_L, 1.4 * k))
    g.add_color_stop_rgb(1, *shade(WOOD_D, k))
    ctx.set_source(g)
    ctx.arc(x, y, r * 0.25, 0, 6.3)
    ctx.fill()


def fireplace(ctx):
    """Carved surround on the right; the firebox beyond it, lit."""
    # firebox: dark brick with the fire
    ctx.set_source_rgb(0.06, 0.02, 0.015)
    ctx.rectangle(905, 1130, 200, 800)
    ctx.fill()
    g = cairo.RadialGradient(1010, 1640, 20, 1010, 1640, 420)
    g.add_color_stop_rgba(0, 1, 0.55, 0.15, 0.95)
    g.add_color_stop_rgba(0.35, 0.85, 0.3, 0.06, 0.65)
    g.add_color_stop_rgba(1, 0.2, 0.04, 0.01, 0)
    ctx.set_source(g)
    ctx.rectangle(905, 1130, 200, 800)
    ctx.fill()
    # logs
    for (x, y, w, h, a) in ((930, 1735, 190, 46, -0.12), (950, 1770, 170, 50, 0.1)):
        ctx.save()
        ctx.translate(x + w / 2, y + h / 2)
        ctx.rotate(a)
        g = cairo.LinearGradient(0, -h / 2, 0, h / 2)
        g.add_color_stop_rgb(0, 0.35, 0.16, 0.06)
        g.add_color_stop_rgb(0.5, 0.18, 0.07, 0.03)
        g.add_color_stop_rgb(1, 0.05, 0.02, 0.01)
        ctx.set_source(g)
        ctx.rectangle(-w / 2, -h / 2, w, h)
        ctx.fill()
        ctx.restore()
    rnd = random.Random(5)
    for i in range(26):
        x = rnd.uniform(925, 1090)
        hgt = rnd.uniform(60, 300) * (1 - abs(x - 1010) / 260)
        fw = rnd.uniform(16, 40)
        y = 1745 + rnd.uniform(-10, 15)
        for kk, col, a in ((1.0, (0.95, 0.32, 0.05), 0.75), (0.72, (1, 0.62, 0.15), 0.85), (0.42, (1, 0.9, 0.55), 0.9)):
            ctx.set_source_rgba(*col, a)
            ctx.move_to(x + rnd.uniform(-8, 8), y - hgt * kk)
            ctx.curve_to(x + fw * kk, y - hgt * 0.4 * kk, x + fw * 0.9 * kk, y, x, y + 6)
            ctx.curve_to(x - fw * 0.9 * kk, y, x - fw * kk, y - hgt * 0.4 * kk, x + rnd.uniform(-6, 6), y - hgt * kk)
            ctx.fill()
    for i in range(60):
        glow_dot(ctx, rnd.uniform(920, 1100), rnd.uniform(1740, 1800), rnd.uniform(2, 5), (1, 0.6, 0.2), rnd.uniform(0.5, 1))


def surround(ctx):
    # pilaster in front of the firebox
    bevel_rect(ctx, 800, 360, 120, 1600, 14, WOOD_M, 0.9)
    bevel_rect(ctx, 822, 600, 76, 980, 10, WOOD_M, 0.75)
    # fluting
    for i in range(4):
        x = 834 + i * 17
        g = cairo.LinearGradient(x, 0, x + 12, 0)
        g.add_color_stop_rgb(0, *shade(WOOD_D, 0.8))
        g.add_color_stop_rgb(0.4, *shade(WOOD_L, 0.95))
        g.add_color_stop_rgb(1, *shade(WOOD_D, 0.7))
        ctx.set_source(g)
        ctx.rectangle(x, 640, 12, 900)
        ctx.fill()
    bevel_rect(ctx, 806, 400, 108, 170, 12, WOOD_M, 1.0)
    rosette(ctx, 860, 485, 52, 1.1)
    bevel_rect(ctx, 806, 1600, 108, 200, 12, WOOD_M, 0.85)
    # the arch of the firebox opening, carved
    ctx.set_source_rgb(*shade(WOOD_M, 0.8))
    ctx.rectangle(905, 1040, 200, 90)
    ctx.fill()
    g = cairo.LinearGradient(0, 1040, 0, 1130)
    g.add_color_stop_rgb(0, *shade(WOOD_L, 0.9))
    g.add_color_stop_rgb(1, *shade(WOOD_D, 0.6))
    ctx.set_source(g)
    ctx.arc(1110, 1240, 205, math.pi, 1.5 * math.pi)
    ctx.line_to(1110, 1040)
    ctx.line_to(905, 1040)
    ctx.close_path()
    ctx.fill()
    # the fire lights the inner faces of the wood
    g = cairo.LinearGradient(905, 0, 830, 0)
    g.add_color_stop_rgba(0, 1, 0.5, 0.15, 0.35)
    g.add_color_stop_rgba(1, 1, 0.5, 0.15, 0)
    ctx.set_source(g)
    ctx.rectangle(830, 1250, 75, 700)
    ctx.fill()
    # mantel shelf
    bevel_rect(ctx, 760, 300, 360, 70, 12, WOOD_M, 1.05)


def jingle_bell(ctx, x, y, r, k=1.0):
    sphere(ctx, x, y, r, GOLD, k, seed=int(x))
    # the slot and its two holes
    ctx.set_source_rgba(0.12, 0.06, 0.01, 0.95)
    ctx.set_line_width(r * 0.12)
    ctx.move_to(x - r * 0.05, y + r * 0.2)
    ctx.line_to(x - r * 0.05, y + r * 0.92)
    ctx.stroke()
    for dy in (0.18, 0.62):
        ctx.arc(x - r * 0.05, y + r * dy + r * 0.05, r * 0.16, 0, 6.3)
        ctx.fill()
    ctx.set_source_rgba(0.35, 0.22, 0.05, 0.7)
    ctx.set_line_width(r * 0.06)
    ctx.arc(x, y, r * 0.98, 0.15 * math.pi, 0.85 * math.pi)
    ctx.stroke()


def glossy_holly(ctx, x, y, s, a, k=1.0, gold=0.0):
    """A shiny holly leaf, deep green to gilded lime where the light catches it."""
    ctx.save()
    hi = mix((0.16, 0.30, 0.08), (0.72, 0.62, 0.2), gold * 0.8)
    g = cairo.LinearGradient(x, y, x + math.cos(a) * s, y + math.sin(a) * s)
    g.add_color_stop_rgb(0, *shade(GREEN_DARK, 1.8 * k))
    g.add_color_stop_rgb(0.5, *shade(hi, k))
    g.add_color_stop_rgb(1, *shade(GREEN_MID, 1.4 * k))
    ctx.set_source(g)
    holly(ctx, x, y, s, a)
    # shine
    ctx.set_source_rgba(1, 0.95, 0.7, 0.18 * k)
    holly(ctx, x + math.cos(a + 1.57) * s * 0.03, y + math.sin(a + 1.57) * s * 0.03, s * 0.9, a)
    ctx.set_source_rgba(*shade(GREEN_DARK, 1.2), 0.8)
    ctx.set_line_width(max(1, s * 0.025))
    ctx.move_to(x, y)
    ctx.line_to(x + math.cos(a) * s * 0.92, y + math.sin(a) * s * 0.92)
    ctx.stroke()
    ctx.restore()


def berry_cluster(ctx, x, y, r, n, rnd, k=1.0):
    for i in range(n):
        a = rnd.uniform(0, 6.28)
        rr = r * 1.8 * math.sqrt(rnd.random())
        sphere(ctx, x + math.cos(a) * rr, y + math.sin(a) * rr, r * rnd.uniform(0.85, 1.1), (0.62, 0.03, 0.06), k, seed=i + int(x))


def garland(ctx, rnd, y0=110, x0=-80, x1=1160, sag=70, lights=True, s=1.0):
    """A thick garland across the top, sagging slightly, with holly, berries and lights."""
    path = lambda t: (x0 + (x1 - x0) * t, y0 + sag * math.sin(math.pi * t) - 40 * math.sin(2 * math.pi * t))
    # pine: needle tufts in depth order
    T = Tree(0, 0, 1, 1, seed=3)
    items = []
    for i in range(int(1400 * s)):
        t = rnd.random()
        px, py = path(t)
        dep = rnd.random()
        px += rnd.uniform(-1, 1) * 30
        py += rnd.uniform(-1, 1) * 120 * (0.4 + dep)
        items.append((dep, px, py))
    items.sort()
    for dep, px, py in items:
        L = rnd.uniform(60, 120)
        ang = rnd.uniform(0, 6.28) if rnd.random() < 0.3 else math.atan2(rnd.uniform(0.2, 1), rnd.uniform(-1, 1))
        b = 0.2 + 0.8 * dep ** 1.2
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ux, uy = math.cos(ang), math.sin(ang)
        bx, by = px - ux * L * 0.5, py - uy * L * 0.5
        ctx.set_source_rgba(*shade((0.2, 0.13, 0.06), 0.5 + b * 0.5), 1)
        ctx.set_line_width(2.2)
        ctx.move_to(bx, by)
        ctx.line_to(px + ux * L * 0.5, py + uy * L * 0.5)
        ctx.stroke()
        cols = [mix(GREEN_DARK, GREEN_MID, b), mix(GREEN_MID, GREEN_LIGHT, b), mix(GREEN_LIGHT, GREEN_TIP, b)]
        for kk in range(3):
            ctx.set_source_rgba(*cols[kk], 1)
            ctx.set_line_width(1.6)
            for j in range(10):
                tt = rnd.random()
                qx, qy = bx + ux * L * tt, by + uy * L * tt
                a = ang + rnd.choice((-1, 1)) * rnd.uniform(0.4, 1.0)
                nl = L * rnd.uniform(0.13, 0.22)
                ctx.move_to(qx, qy)
                ctx.line_to(qx + math.cos(a) * nl, qy + math.sin(a) * nl)
            ctx.stroke()
        if lights and rnd.random() < 0.13:
            glow_dot(ctx, px, py, 30, (1, 0.68, 0.28), 0.5 * (0.4 + b))
            glow_dot(ctx, px, py, 9, (1, 0.94, 0.75), 1.0)
        if rnd.random() < 0.028:
            glossy_holly(ctx, px, py, rnd.uniform(70, 110), rnd.uniform(0, 6.28), 0.7 + 0.5 * dep, gold=rnd.uniform(0.2, 0.9))
        if rnd.random() < 0.02:
            berry_cluster(ctx, px, py, rnd.uniform(9, 13), rnd.randint(4, 8), rnd, 0.8 + 0.3 * dep)


def ribbon_tail(ctx, x, y0, y1, w):
    """A red velvet ribbon hanging down from the garland in a loose fold."""
    base = (0.5, 0.02, 0.07)
    for sgn, dx, kk in ((-1, -w * 0.3, 0.75), (1, w * 0.35, 1.0)):
        g = cairo.LinearGradient(x + dx - w / 2, 0, x + dx + w / 2, 0)
        g.add_color_stop_rgb(0, *shade(base, 0.35 * kk))
        g.add_color_stop_rgb(0.4, *lighten(shade(base, 1.15 * kk), 0.15))
        g.add_color_stop_rgb(1, *shade(base, 0.4 * kk))
        ctx.set_source(g)
        ctx.move_to(x + dx - w / 2, y0)
        ctx.curve_to(x + dx - w / 2 + sgn * 20, y0 + (y1 - y0) * 0.4, x + dx - w / 2 - sgn * 15, y0 + (y1 - y0) * 0.7, x + dx - w / 2 + sgn * 10, y1)
        ctx.line_to(x + dx + w / 2 + sgn * 10, y1 - 22)
        ctx.curve_to(x + dx + w / 2 - sgn * 15, y0 + (y1 - y0) * 0.7, x + dx + w / 2 + sgn * 20, y0 + (y1 - y0) * 0.4, x + dx + w / 2, y0)
        ctx.close_path()
        ctx.fill()


def candle2(ctx, x, y, w, h, rnd):
    """An ivory pillar candle lit from within at the top, with drips and a living flame."""
    top = y - h
    g = cairo.LinearGradient(x - w / 2, 0, x + w / 2, 0)
    for o, c in ((0, (0.36, 0.25, 0.16)), (0.18, (0.7, 0.58, 0.43)), (0.42, (0.9, 0.82, 0.68)), (0.62, (0.8, 0.69, 0.54)), (0.86, (0.52, 0.39, 0.27)), (1, (0.25, 0.16, 0.1))):
        g.add_color_stop_rgb(o, *c)
    ctx.set_source(g)
    ctx.rectangle(x - w / 2, top + w * 0.08, w, h - w * 0.08)
    ctx.fill()
    # translucent glow under the flame
    g = cairo.LinearGradient(0, top, 0, top + w * 2.4)
    g.add_color_stop_rgba(0, 1, 0.8, 0.48, 0.62)
    g.add_color_stop_rgba(0.35, 1, 0.72, 0.4, 0.3)
    g.add_color_stop_rgba(1, 1, 0.75, 0.42, 0)
    ctx.set_source(g)
    ctx.rectangle(x - w / 2, top + w * 0.08, w, w * 2.4)
    ctx.fill()
    # drips
    for i in range(3):
        dx = rnd.uniform(-0.38, 0.38) * w
        dl = rnd.uniform(0.25, 0.9) * w
        dw = rnd.uniform(0.08, 0.14) * w
        g = cairo.LinearGradient(x + dx - dw, 0, x + dx + dw, 0)
        g.add_color_stop_rgba(0, 0.7, 0.58, 0.42, 0.9)
        g.add_color_stop_rgba(0.5, 1, 0.95, 0.85, 0.95)
        g.add_color_stop_rgba(1, 0.65, 0.52, 0.38, 0.9)
        ctx.set_source(g)
        ctx.move_to(x + dx - dw, top + w * 0.06)
        ctx.line_to(x + dx - dw, top + dl)
        ctx.arc_negative(x + dx, top + dl, dw, math.pi, 0)
        ctx.line_to(x + dx + dw, top + w * 0.06)
        ctx.close_path()
        ctx.fill()
    # melted rim
    ctx.save()
    ctx.translate(x, top + w * 0.08)
    ctx.scale(w / 2, w * 0.11)
    g = cairo.RadialGradient(0, 0, 0, 0, 0, 1)
    g.add_color_stop_rgb(0, 1, 0.86, 0.55)
    g.add_color_stop_rgb(0.75, 0.95, 0.8, 0.58)
    g.add_color_stop_rgb(1, 1, 0.97, 0.9)
    ctx.set_source(g)
    ctx.arc(0, 0, 1, 0, 6.3)
    ctx.restore()
    ctx.fill()
    fx, fy = x, top + w * 0.02
    fh, fw = w * 1.15, w * 0.2
    glow_dot(ctx, fx, fy - fh * 0.5, fh * 3.6, (1, 0.58, 0.2), 0.3)
    glow_dot(ctx, fx, fy - fh * 0.5, fh * 1.4, (1, 0.8, 0.45), 0.45)
    # blue root of the flame
    ctx.set_source_rgba(0.35, 0.45, 1, 0.55)
    ctx.save()
    ctx.translate(fx, fy - fh * 0.08)
    ctx.scale(fw * 0.9, fh * 0.12)
    ctx.arc(0, 0, 1, 0, 6.3)
    ctx.restore()
    ctx.fill()
    for kk, col, a in ((1.0, (1, 0.55, 0.12), 0.85), (0.78, (1, 0.8, 0.4), 0.95), (0.5, (1, 0.96, 0.82), 1)):
        ctx.set_source_rgba(*col, a)
        ctx.move_to(fx, fy - fh * kk)
        ctx.curve_to(fx + fw * kk * 1.3, fy - fh * 0.42 * kk, fx + fw * kk, fy, fx, fy + fw * 0.2)
        ctx.curve_to(fx - fw * kk, fy, fx - fw * kk * 1.3, fy - fh * 0.42 * kk, fx, fy - fh * kk)
        ctx.close_path()
        ctx.fill()
    ctx.set_source_rgba(0.15, 0.06, 0.03, 0.9)
    ctx.set_line_width(1.6)
    ctx.move_to(fx, fy + 2)
    ctx.curve_to(fx + 1, fy - fh * 0.1, fx - 1, fy - fh * 0.16, fx + 1, fy - fh * 0.2)
    ctx.stroke()


def holder(ctx, x, y, w):
    """A turned brass candlestick: a drip pan, a stem with knops and a wide stepped foot."""
    prof = [(0, 0.55), (6, 0.98), (14, 0.98), (20, 0.4), (28, 0.24), (40, 0.34), (50, 0.24), (100, 0.18), (112, 0.36),
            (124, 0.2), (170, 0.24), (188, 0.46), (204, 0.78), (216, 0.98), (226, 0.98), (232, 0.7)]
    pts = []
    for i in range(len(prof) - 1):
        (y0, a), (y1, b) = prof[i], prof[i + 1]
        for k in range(6):
            t = k / 6
            tt = (1 - math.cos(t * math.pi)) / 2
            pts.append((y0 + (y1 - y0) * t, (a + (b - a) * tt) * w * 0.62))
    pts.append((prof[-1][0], prof[-1][1] * w * 0.62))
    g = cairo.LinearGradient(x - w * 0.62, 0, x + w * 0.62, 0)
    for o, c in ((0, (0.22, 0.12, 0.03)), (0.22, (0.75, 0.55, 0.22)), (0.36, (1.0, 0.86, 0.5)), (0.5, (0.7, 0.5, 0.18)),
                 (0.75, (0.88, 0.68, 0.32)), (1, (0.2, 0.11, 0.03))):
        g.add_color_stop_rgb(o, *c)
    ctx.set_source(g)
    ctx.move_to(x - pts[0][1], y + pts[0][0])
    for (py, hw) in pts:
        ctx.line_to(x - hw, y + py)
    for (py, hw) in reversed(pts):
        ctx.line_to(x + hw, y + py)
    ctx.close_path()
    ctx.fill()
    # rings of light on the knops
    for (py, hw) in ((10, 0.98), (40, 0.34), (112, 0.36), (220, 0.98)):
        ctx.set_source_rgba(1, 0.92, 0.65, 0.5)
        ctx.set_line_width(1.5)
        ctx.move_to(x - hw * w * 0.55, y + py)
        ctx.line_to(x + hw * w * 0.2, y + py)
        ctx.stroke()


def ribbon_tail(ctx, x, y0, y1, w):
    """Two velvet ribbon tails hanging from the garland, each cut in a V."""
    base = (0.5, 0.02, 0.07)
    for (dx, sway, length, kk) in ((-w * 0.45, -26, 1.0, 0.8), (w * 0.4, 34, 0.86, 1.0)):
        x0 = x + dx
        yb = y0 + (y1 - y0) * length
        xe = x0 + sway
        g = cairo.LinearGradient(x0 - w / 2, 0, x0 + w / 2, 0)
        g.add_color_stop_rgb(0, *shade(base, 0.35 * kk))
        g.add_color_stop_rgb(0.3, *lighten(shade(base, 1.2 * kk), 0.12))
        g.add_color_stop_rgb(0.55, *shade(base, 0.9 * kk))
        g.add_color_stop_rgb(1, *shade(base, 0.38 * kk))
        ctx.set_source(g)
        ctx.move_to(x0 - w / 2, y0)
        ctx.curve_to(x0 - w / 2, y0 + (yb - y0) * 0.5, xe - w / 2, yb - (yb - y0) * 0.3, xe - w / 2, yb)
        ctx.line_to(xe, yb - w * 0.45)
        ctx.line_to(xe + w / 2, yb)
        ctx.curve_to(xe + w / 2, yb - (yb - y0) * 0.3, x0 + w / 2, y0 + (yb - y0) * 0.5, x0 + w / 2, y0)
        ctx.close_path()
        ctx.fill()


def wainscot(ctx):
    """Panelled wall: tall raised panels, which go soft out of focus."""
    for i, x in enumerate(range(-60, 780, 210)):
        bevel_rect(ctx, x + 20, 470, 170, 900, 10, (0.30, 0.04, 0.07), 1.0)
        bevel_rect(ctx, x + 20, 1420, 170, 420, 10, (0.30, 0.04, 0.07), 0.95)
    ctx.set_source_rgb(0.2, 0.025, 0.05)
    ctx.rectangle(-20, 1380, 820, 26)
    ctx.fill()


def mantel_scene(seed=9):
    rnd = random.Random(seed)
    # ---- far: wall, panels, carved surround and the fire, out of focus
    s, ctx = surface()
    wallpaint(ctx)
    wainscot(ctx)
    g = cairo.RadialGradient(430, 950, 50, 430, 950, 1100)
    g.add_color_stop_rgba(0, 0.5, 0.08, 0.08, 0.35)
    g.add_color_stop_rgba(1, 0, 0, 0, 0.35)
    ctx.set_source(g)
    ctx.paint()
    fireplace(ctx)
    surround(ctx)
    far = blur(to_np(s)[..., :3], 7)
    bk, bc = surface()
    for i in range(26):
        bokeh(bc, rnd.uniform(910, 1090), rnd.uniform(1450, 1800), rnd.uniform(8, 20), (1, rnd.uniform(0.5, 0.75), 0.25), rnd.uniform(0.25, 0.6))
    for i in range(10):
        bokeh(bc, rnd.uniform(0, 780), rnd.uniform(300, 420), rnd.uniform(14, 30), (1, 0.7, 0.35), rnd.uniform(0.15, 0.35))
    far = cv2.add(far, to_np(bk)[..., :3])
    # ---- garland, ribbon and bells in focus
    g, gc = surface()
    ribbon_tail(gc, 760, 230, 560, 56)
    for (x, y, r) in ((728, 590, 30), (785, 615, 34), (752, 655, 28)):
        gc.set_source_rgba(0.5, 0.02, 0.07, 1)
        gc.set_line_width(5)
        gc.move_to(760, 540)
        gc.line_to(x, y - r)
        gc.stroke()
        jingle_bell(gc, x, y, r)
    garland(gc, rnd, y0=120, sag=60)
    gl = blur(to_np(g), 0.7)
    # out-of-focus pine right at the lens, along the very top
    f, fc = surface()
    for i in range(5):
        pine_bough(fc, -80 + i * 260, -30, 160 + i * 260, 40, 90, rnd, 0.35, 1.2)
    fl = blur(to_np(f), 6)
    # ---- candles at the foot, left
    c, cc = surface()
    for (x, top, w) in ((62, 1400, 70), (176, 1540, 64)):
        hb = 1650 + (top - 1400) * 0.22
        holder(cc, x, hb, w)
        candle2(cc, x, hb, w, hb - top, rnd)
    gt = cairo.LinearGradient(0, 1860, 0, 1920)
    gt.add_color_stop_rgb(0, 0.42, 0.26, 0.12)
    gt.add_color_stop_rgb(1, 0.12, 0.06, 0.03)
    cc.set_source(gt)
    cc.move_to(-20, 1872)
    cc.curve_to(200, 1858, 420, 1868, 560, 1920)
    cc.line_to(-20, 1920)
    cc.close_path()
    cc.fill()
    for i in range(3):
        pine_bough(cc, -40 + i * 40, 1900 - i * 20, 360 - i * 30, 1830 + i * 15, 60, rnd, 0.6, 1.6)
    berry_cluster(cc, 250, 1840, 13, 9, rnd)
    berry_cluster(cc, 40, 1880, 12, 7, rnd)
    for (x, y, sz, a) in ((300, 1810, 90, -0.4), (120, 1850, 80, -2.6)):
        glossy_holly(cc, x, y, sz, a, 0.8, 0.3)
    cl = blur(to_np(c), 0.6)
    img = np.dstack([far, np.full(far.shape[:2], 255, np.uint8)])
    img = over(img, gl)
    img = over(img, cl)
    img = over(img, fl)[..., :3]
    # candle and fire light on the wall
    lt, lc = surface()
    glow_dot(lc, 62, 1340, 460, (1, 0.6, 0.25), 0.2)
    glow_dot(lc, 176, 1480, 400, (1, 0.6, 0.25), 0.16)
    glow_dot(lc, 1000, 1600, 560, (1, 0.5, 0.15), 0.22)
    img = cv2.add(img, to_np(lt)[..., :3])
    img = bloom(img, thresh=196, sigmas=(3, 10, 28), k=(0.55, 0.5, 0.45))
    img = vignette(img, 0.42, cx=0.42, cy=0.5)
    img = grain(img, 5, seed=7)
    return img


if __name__ == '__main__':
    import time
    t0 = time.time()
    img = mantel_scene()
    cv2.imwrite('out/mantel.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    print('done', time.time() - t0)
