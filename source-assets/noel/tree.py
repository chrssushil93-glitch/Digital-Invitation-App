"""A dressed Christmas tree, built needle by needle in 3D and drawn back to front with cairo.

Branch tips (sprays) sit on and inside a cone; ornaments, poinsettias, gold picks, fairy lights and a
satin ribbon sit among them, all sorted by depth so the front branches overlap what is behind them.
"""
import math, random
import cairocffi as cairo
from util import *

GREEN_DARK = (0.016, 0.055, 0.03)
GREEN_MID = (0.055, 0.15, 0.07)
GREEN_LIGHT = (0.15, 0.27, 0.11)
GREEN_TIP = (0.34, 0.40, 0.17)

GOLD = (0.83, 0.62, 0.24)
CHAMPAGNE = (0.86, 0.71, 0.50)
RED = (0.58, 0.04, 0.09)
WINE = (0.38, 0.02, 0.07)

LIGHT = (-0.38, -0.45, 0.81)  # towards the viewer, from the upper left


def norm(v):
    l = math.sqrt(sum(x * x for x in v)) or 1
    return tuple(x / l for x in v)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


class Tree:
    def __init__(self, cx, y0, height, slope, seed=7, tilt=0.06):
        self.cx, self.y0, self.Ht, self.slope, self.tilt = cx, y0, height, slope, tilt
        self.rng = random.Random(seed)
        self.items = []  # (z, kind, data)
        self.lights = []  # (x, y, z_norm, rf)

    def R(self, h):
        return self.slope * self.Ht * max(h, 0.0) ** 0.97

    def pos(self, h, th, rf):
        r = self.R(h) * rf
        x = r * math.sin(th)
        z = r * math.cos(th)
        y = self.y0 + h * self.Ht
        return self.cx + x, y + self.tilt * z, z

    # ------------------------------------------------------------------ placing things

    def place_sprays(self, n):
        rnd = self.rng
        for i in range(n):
            # density follows the cone's girth
            h = math.sqrt(rnd.random()) ** 1.05
            h = 0.004 + h * 1.0
            layer = rnd.random()
            if layer < 0.18:
                rf = rnd.uniform(0.35, 0.7)  # deep inside: darkness between branches
            elif layer < 0.45:
                rf = rnd.uniform(0.7, 0.92)
            else:
                rf = rnd.uniform(0.9, 1.06)
            th = rnd.uniform(-math.pi, math.pi)
            x, y, z = self.pos(h, th, rf)
            if z < -self.R(h) * 0.35 and rf > 0.5:
                continue  # hidden behind
            self.items.append((z, 'spray', (h, th, rf, x, y)))

    def place_lights(self, n):
        rnd = self.rng
        for i in range(n):
            h = 0.02 + math.sqrt(rnd.random()) * 1.0
            rf = rnd.uniform(0.78, 1.04)
            th = rnd.uniform(-math.pi * 0.62, math.pi * 0.62)
            x, y, z = self.pos(h, th, rf)
            self.items.append((z + 0.5, 'light', (x, y, h, z, rf, th)))

    def place_spaced(self, n, kind, size_fn, hr=(0.05, 1.0), cmin=-0.15, rfr=(0.94, 1.0), sep=1.0, tries=4000):
        rnd = self.rng
        placed = []
        for _ in range(tries):
            if len(placed) >= n:
                break
            h = rnd.uniform(*hr)
            h = hr[0] + (hr[1] - hr[0]) * math.sqrt(rnd.random())
            th = rnd.uniform(-math.pi * 0.55, math.pi * 0.55)
            if math.cos(th) < cmin:
                continue
            rf = rnd.uniform(*rfr)
            x, y, z = self.pos(h, th, rf)
            s = size_fn(h)
            if any((x - px) ** 2 + (y - py) ** 2 < ((s + ps) * sep) ** 2 for px, py, ps in placed):
                continue
            placed.append((x, y, s))
            self.items.append((z, kind, (x, y, s, h, th)))
        return placed

    def ribbon(self, h0=0.03, h1=1.15, turns=2.6, th0=0.35, w0=46, w1=140, steps=520):
        S = self.slope
        pts = []
        for i in range(steps + 1):
            t = i / steps
            h = h0 + (h1 - h0) * t
            th = th0 - turns * 2 * math.pi * t
            rf = 1.13 + 0.08 * math.sin(t * math.pi * 7.0 + 0.6)
            r = self.R(h) * rf
            c = (r * math.sin(th), self.y0 + h * self.Ht, r * math.cos(th))
            nrm = norm((math.sin(th), -S, math.cos(th)))
            w = w0 + (w1 - w0) * min(1, h) ** 0.9
            pts.append((t, h, th, c, nrm, w))
        quads = []
        for i in range(steps):
            t, h, th, c, n, w = pts[i]
            t2, h2, th2, c2, n2, w2 = pts[i + 1]
            T = norm(tuple(c2[k] - c[k] for k in range(3)))
            # the ribbon twists as it falls, so its visible width breathes
            tw = 0.75 * math.sin(t * math.pi * 5.2 + 1.1)
            B0 = norm(cross(n, T))
            # rotate B0 and n around T by tw
            ct, st = math.cos(tw), math.sin(tw)
            B = tuple(B0[k] * ct + n[k] * st for k in range(3))
            N = tuple(n[k] * ct - B0[k] * st for k in range(3))
            quads.append((c, B, N, w, T))
        for i in range(steps - 1):
            c, B, N, w, T = quads[i]
            c2, B2, N2, w2, _ = quads[i + 1]
            pa = [tuple(c[k] + B[k] * w / 2 for k in range(3)), tuple(c[k] - B[k] * w / 2 for k in range(3))]
            pb = [tuple(c2[k] + B2[k] * w2 / 2 for k in range(3)), tuple(c2[k] - B2[k] * w2 / 2 for k in range(3))]
            z = (c[2] + c2[2]) / 2 + 6
            self.items.append((z, 'rib', (pa, pb, N)))

    # ------------------------------------------------------------------ drawing

    def proj(self, p):
        return self.cx + p[0], p[1] + self.tilt * p[2]

    def draw(self, ctx):
        self.items.sort(key=lambda it: it[0])
        for z, kind, d in self.items:
            getattr(self, 'd_' + kind)(ctx, d)

    def d_spray(self, ctx, d):
        h, th, rf, x, y = d
        rnd = self.rng
        R = self.R(h)
        c = math.cos(th)
        s = math.sin(th)
        # depth and side lighting
        front = (c + 1) / 2
        depth = 0.12 + 0.88 * (front ** 1.25)
        inner = 0.22 + 0.78 * min(1, max(0, (rf - 0.35) / 0.68)) ** 1.7
        side = 1.0 + 0.18 * (-s)  # light from the left
        top = 0.9 + 0.2 * (1 - h)
        clump = 0.78 + 0.22 * math.sin(x * 0.021 + 1.3) * math.sin(y * 0.017 + 0.4) + 0.14 * math.sin(x * 0.007 - y * 0.011)
        b = clamp01(depth * inner * side * top * 0.86 * clump)
        L = (24 + 72 * min(1, h) ** 0.75) * rnd.uniform(0.75, 1.25)
        droop = rnd.uniform(0.35, 0.75)
        dx, dy = s * 1.0, droop + 0.06 * c
        m = math.hypot(dx, dy)
        ang = math.atan2(dy, dx) + rnd.uniform(-0.22, 0.22)
        Lp = L * (0.45 + 0.55 * min(1, m / math.hypot(1, droop)))
        ux, uy = math.cos(ang), math.sin(ang)
        bx, by = x - ux * Lp * 0.55, y - uy * Lp * 0.55
        spread = math.radians(58 + 85 * max(0, c - 0.35))
        # twig
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.set_source_rgba(*shade((0.20, 0.14, 0.07), 0.5 + b * 0.6), 0.9)
        ctx.set_line_width(1.6 + L * 0.015)
        ctx.move_to(bx, by)
        ctx.line_to(x + ux * Lp * 0.45, y + uy * Lp * 0.45)
        ctx.stroke()
        # needles in three shades
        bins = [[], [], []]
        nn = int(14 + L * 0.42)
        for i in range(nn):
            t = 0.06 + 0.94 * (i / nn) ** 0.85
            px = bx + ux * Lp * t
            py = by + uy * Lp * t
            a = ang + rnd.choice((-1, 1)) * rnd.uniform(0.28, 1.0) * spread
            nl = L * rnd.uniform(0.15, 0.27) * (1 - 0.3 * t)
            ex, ey = px + math.cos(a) * nl, py + math.sin(a) * nl
            k = min(2, int(rnd.random() * 1.6 + t * 1.5))
            bins[k].append((px, py, ex, ey))
        # tuft at the tip
        tx, ty = x + ux * Lp * 0.45, y + uy * Lp * 0.45
        for i in range(6):
            a = ang + rnd.uniform(-0.7, 0.7)
            nl = L * rnd.uniform(0.12, 0.2)
            bins[2].append((tx, ty, tx + math.cos(a) * nl, ty + math.sin(a) * nl))
        cols = [mix(GREEN_DARK, GREEN_MID, b * 0.9), mix(GREEN_MID, GREEN_LIGHT, b), mix(GREEN_LIGHT, GREEN_TIP, b * 0.85)]
        var = rnd.uniform(0.85, 1.12)
        warm = rnd.uniform(0, 0.12) * b
        for k in range(3):
            col = shade(cols[k], var * (0.55 + 0.5 * b))
            col = (clamp01(col[0] + warm * 0.9), clamp01(col[1] + warm * 0.6), col[2])
            ctx.set_source_rgba(*col, 1)
            ctx.set_line_width(1.25 + 0.6 * k * 0.5 + L * 0.006)
            for (px, py, ex, ey) in bins[k]:
                ctx.move_to(px, py)
                ctx.line_to(ex, ey)
            ctx.stroke()

    def d_light(self, ctx, d):
        x, y, h, z, rf, th = d
        R = self.R(h)
        vis = (math.cos(th) + 1) / 2
        r = 2.6 + 3.0 * min(1, h) + self.rng.uniform(-0.5, 1.0)
        a = 0.6 + 0.4 * vis
        glow_dot(ctx, x, y, r * 6.5, (1.0, 0.70, 0.28), 0.38 * a)
        glow_dot(ctx, x, y, r * 2.4, (1.0, 0.86, 0.55), 0.9 * a)
        ctx.set_source_rgba(1, 0.98, 0.9, 1)
        ctx.arc(x, y, r * 0.75, 0, 2 * math.pi)
        ctx.fill()
        self.lights.append((x, y, vis, rf))

    def d_orn(self, ctx, d):
        x, y, r, h, th = d
        rnd = random.Random(int(x * 13 + y * 7))
        col = rnd.choices([GOLD, RED, CHAMPAGNE, WINE], weights=[3.2, 3.6, 1.6, 1.6])[0]
        vis = (math.cos(th) + 1) / 2
        k = 0.55 + 0.45 * vis
        sphere(ctx, x, y, r, col, k, glitter=rnd.random() < 0.25, seed=int(x + y))

    def d_flower(self, ctx, d):
        x, y, s, h, th = d
        poinsettia(ctx, x, y, s, rot=self.rng.uniform(0, 6.28), squash=0.8 + 0.18 * math.cos(th), seed=int(x * 3 + y))

    def d_pick(self, ctx, d):
        x, y, s, h, th = d
        ang = math.atan2(0.55, math.sin(th)) + self.rng.uniform(-0.6, 0.6)
        gold_pick(ctx, x, y, s, ang, self.rng)

    def d_rib(self, ctx, d):
        pa, pb, N = d
        A1, A2 = self.proj(pa[0]), self.proj(pa[1])
        B1, B2 = self.proj(pb[0]), self.proj(pb[1])
        facing = N[2]
        back = facing < 0
        lit = max(0.0, dot(N if not back else tuple(-x for x in N), LIGHT))
        base = (0.50, 0.02, 0.07) if not back else (0.30, 0.01, 0.04)
        k = 0.35 + 0.85 * lit
        mid = shade(base, k)
        hi = lighten(shade(base, k * 1.25), 0.18 + 0.35 * lit ** 6)
        edge = shade(base, k * 0.45)
        # extend a little past the next pair so neighbouring quads overlap without seams
        ex = 0.35
        B1e = (B1[0] + (B1[0] - A1[0]) * ex, B1[1] + (B1[1] - A1[1]) * ex)
        B2e = (B2[0] + (B2[0] - A2[0]) * ex, B2[1] + (B2[1] - A2[1]) * ex)
        g = cairo.LinearGradient(A1[0], A1[1], A2[0], A2[1])
        g.add_color_stop_rgb(0, *edge)
        g.add_color_stop_rgb(0.12, *mid)
        g.add_color_stop_rgb(0.42, *hi)
        g.add_color_stop_rgb(0.6, *mid)
        g.add_color_stop_rgb(0.9, *shade(mid, 0.8))
        g.add_color_stop_rgb(1, *edge)
        ctx.set_source(g)
        ctx.move_to(*A1)
        ctx.line_to(*B1e)
        ctx.line_to(*B2e)
        ctx.line_to(*A2)
        ctx.close_path()
        ctx.fill()
        # fine gold selvedge
        ctx.set_line_width(1.4)
        ctx.set_source_rgba(*lighten(GOLD, 0.2 * lit), 0.35 + 0.5 * lit)
        ctx.move_to(*A1)
        ctx.line_to(*B1)
        ctx.move_to(*A2)
        ctx.line_to(*B2)
        ctx.stroke()


# ---------------------------------------------------------------------- decorations


def sphere(ctx, x, y, r, col, k=1.0, glitter=False, seed=0):
    rnd = random.Random(seed)
    # nestle: a soft shadow among the needles
    g = cairo.RadialGradient(x + r * 0.15, y + r * 0.2, r * 0.6, x + r * 0.15, y + r * 0.2, r * 1.45)
    g.add_color_stop_rgba(0, 0, 0, 0, 0.55)
    g.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.set_source(g)
    ctx.arc(x + r * 0.15, y + r * 0.2, r * 1.45, 0, 2 * math.pi)
    ctx.fill()
    c = shade(col, k)
    g = cairo.RadialGradient(x - r * 0.35, y - r * 0.42, r * 0.05, x - r * 0.1, y - r * 0.1, r * 1.18)
    g.add_color_stop_rgb(0, *lighten(c, 0.55))
    g.add_color_stop_rgb(0.22, *lighten(c, 0.12))
    g.add_color_stop_rgb(0.55, *c)
    g.add_color_stop_rgb(0.85, *shade(c, 0.42))
    g.add_color_stop_rgb(1, *shade(c, 0.22))
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.fill()
    # warm rim from the lights behind
    g = cairo.RadialGradient(x + r * 0.55, y + r * 0.6, r * 0.1, x + r * 0.4, y + r * 0.45, r * 0.95)
    g.add_color_stop_rgba(0, 1, 0.75, 0.4, 0.0)
    g.add_color_stop_rgba(0.75, 1, 0.75, 0.4, 0.0)
    g.add_color_stop_rgba(0.93, 1, 0.78, 0.45, 0.55 * k)
    g.add_color_stop_rgba(1, 1, 0.78, 0.45, 0)
    ctx.save()
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.clip()
    ctx.set_source(g)
    ctx.paint()
    if glitter:
        for i in range(int(r * 3)):
            a = rnd.uniform(0, 6.28)
            rr = r * math.sqrt(rnd.random())
            px, py = x + math.cos(a) * rr, y + math.sin(a) * rr
            ctx.set_source_rgba(1, 0.92, 0.7, rnd.uniform(0.2, 0.85) * k)
            ctx.arc(px, py, rnd.uniform(0.4, 1.0), 0, 6.3)
            ctx.fill()
    # reflections of fairy lights
    for i in range(rnd.randint(2, 5)):
        a = rnd.uniform(-2.6, 0.4)
        rr = r * rnd.uniform(0.45, 0.85)
        glow_dot(ctx, x + math.cos(a) * rr, y + math.sin(a) * rr, r * rnd.uniform(0.06, 0.12), (1, 0.93, 0.75), 0.9 * k)
    ctx.restore()
    # specular
    glow_dot(ctx, x - r * 0.38, y - r * 0.42, r * 0.38, (1, 0.98, 0.92), 0.75 * k)
    ctx.set_source_rgba(1, 1, 1, 0.9 * k)
    ctx.save()
    ctx.translate(x - r * 0.4, y - r * 0.45)
    ctx.rotate(-0.7)
    ctx.scale(r * 0.16, r * 0.09)
    ctx.arc(0, 0, 1, 0, 6.3)
    ctx.restore()
    ctx.fill()
    # cap and loop
    cw, chh = r * 0.36, r * 0.24
    g = cairo.LinearGradient(x - cw / 2, 0, x + cw / 2, 0)
    for o, cc in ((0, shade(GOLD, 0.5)), (0.35, lighten(GOLD, 0.45)), (0.7, GOLD), (1, shade(GOLD, 0.4))):
        g.add_color_stop_rgb(o, *shade(cc, k))
    ctx.set_source(g)
    ctx.rectangle(x - cw / 2, y - r - chh * 0.55, cw, chh)
    ctx.fill()
    ctx.set_source_rgba(*shade(GOLD, 0.7 * k), 1)
    ctx.set_line_width(max(1, r * 0.06))
    ctx.arc(x, y - r - chh * 0.75, r * 0.1, math.pi, 2 * math.pi)
    ctx.stroke()


def petal_path(ctx, L, w):
    ctx.move_to(0, 0)
    ctx.curve_to(L * 0.25, -w * 0.9, L * 0.7, -w * 0.55, L, 0)
    ctx.curve_to(L * 0.7, w * 0.55, L * 0.25, w * 0.9, 0, 0)
    ctx.close_path()


def poinsettia(ctx, x, y, s, rot=0.0, squash=0.9, seed=0, k=1.0):
    rnd = random.Random(seed)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, squash)
    ctx.rotate(rot)
    # shadow
    g = cairo.RadialGradient(0, s * 0.1, s * 0.3, 0, s * 0.1, s * 1.25)
    g.add_color_stop_rgba(0, 0, 0, 0, 0.5)
    g.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.set_source(g)
    ctx.arc(0, s * 0.1, s * 1.25, 0, 6.3)
    ctx.fill()
    for layer, (n, Lk, wk, dk) in enumerate(((7, 1.0, 0.36, 0.72), (6, 0.72, 0.33, 1.0))):
        off = rnd.uniform(0, 1) + layer * 0.45
        for i in range(n):
            a = off + i * 2 * math.pi / n + rnd.uniform(-0.12, 0.12)
            L = s * Lk * rnd.uniform(0.85, 1.1)
            w = L * wk
            ctx.save()
            ctx.rotate(a)
            lit = 0.75 + 0.35 * math.cos(a + 2.3)  # lit from the upper left
            base = shade((0.36, 0.015, 0.05), dk * lit * k)
            midc = shade((0.66, 0.05, 0.09), dk * lit * k)
            edge = shade((0.80, 0.16, 0.16), dk * lit * k)
            g = cairo.LinearGradient(0, 0, L, 0)
            g.add_color_stop_rgb(0, *base)
            g.add_color_stop_rgb(0.45, *midc)
            g.add_color_stop_rgb(1, *edge)
            ctx.set_source(g)
            petal_path(ctx, L, w)
            ctx.fill()
            # velvet sheen across the petal
            g = cairo.LinearGradient(0, -w * 0.5, 0, w * 0.5)
            g.add_color_stop_rgba(0, 1, 0.4, 0.4, 0.12 * lit)
            g.add_color_stop_rgba(0.5, 0, 0, 0, 0)
            g.add_color_stop_rgba(1, 0, 0, 0, 0.25)
            ctx.set_source(g)
            petal_path(ctx, L, w)
            ctx.fill()
            # veins
            ctx.set_source_rgba(*shade(base, 0.6), 0.75)
            ctx.set_line_width(max(0.8, s * 0.018))
            ctx.move_to(L * 0.05, 0)
            ctx.line_to(L * 0.92, 0)
            for j in range(1, 4):
                t = j / 4.2
                ctx.move_to(L * t, 0)
                ctx.line_to(L * (t + 0.16), -w * 0.32)
                ctx.move_to(L * t, 0)
                ctx.line_to(L * (t + 0.16), w * 0.32)
            ctx.stroke()
            ctx.restore()
    # golden centre
    for i in range(11):
        a = rnd.uniform(0, 6.28)
        rr = s * 0.14 * math.sqrt(rnd.random())
        px, py = math.cos(a) * rr, math.sin(a) * rr
        cr = s * rnd.uniform(0.045, 0.065)
        g = cairo.RadialGradient(px - cr * 0.3, py - cr * 0.3, 0, px, py, cr)
        g.add_color_stop_rgb(0, 1, 0.92, 0.55)
        g.add_color_stop_rgb(0.6, 0.85, 0.62, 0.2)
        g.add_color_stop_rgb(1, 0.4, 0.25, 0.05)
        ctx.set_source(g)
        ctx.arc(px, py, cr, 0, 6.3)
        ctx.fill()
    ctx.restore()


def gold_pick(ctx, x, y, s, ang, rnd, k=1.0):
    """A spray of thin gilded leaves on a fine stem."""
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(ang)
    L = s
    ctx.set_source_rgba(*shade(GOLD, 0.55 * k), 1)
    ctx.set_line_width(max(0.8, s * 0.018))
    ctx.move_to(0, 0)
    ctx.curve_to(L * 0.3, -L * 0.05, L * 0.65, -L * 0.04, L, 0)
    ctx.stroke()
    n = 5
    for i in range(n):
        t = 0.18 + i / n * 0.8
        ll = L * 0.36 * (1 - t * 0.45)
        for sgn in (-1, 1):
            ctx.save()
            ctx.translate(L * t, -L * 0.04 * math.sin(t * 3))
            ctx.rotate(sgn * (0.95 - t * 0.35) + rnd.uniform(-0.15, 0.15))
            lit = 0.55 + 0.6 * rnd.random()
            g = cairo.LinearGradient(0, -ll * 0.12, ll * 0.4, ll * 0.12)
            g.add_color_stop_rgb(0, *shade(GOLD, 0.45 * lit * k))
            g.add_color_stop_rgb(0.6, *lighten(shade(GOLD, lit * k), 0.3 * lit))
            g.add_color_stop_rgb(1, *shade(GOLD, 0.6 * lit * k))
            ctx.set_source(g)
            petal_path(ctx, ll, ll * 0.22)
            ctx.fill()
            ctx.restore()
    ctx.translate(L, 0)
    g = cairo.LinearGradient(0, 0, L * 0.25, 0)
    g.add_color_stop_rgb(0, *shade(GOLD, 0.7 * k))
    g.add_color_stop_rgb(1, *lighten(GOLD, 0.35))
    ctx.set_source(g)
    petal_path(ctx, L * 0.25, L * 0.06)
    ctx.fill()
    ctx.restore()
    for i in range(int(s * 0.35)):
        t = rnd.random()
        px = x + math.cos(ang) * L * t + rnd.uniform(-1, 1) * L * 0.18
        py = y + math.sin(ang) * L * t + rnd.uniform(-1, 1) * L * 0.18
        ctx.set_source_rgba(1, 0.92, 0.65, rnd.uniform(0.3, 1) * k)
        ctx.arc(px, py, rnd.uniform(0.4, 1.0), 0, 6.3)
        ctx.fill()


def star(ctx, x, y, R, k=1.0, rot=0.0):
    """A bevelled gold star: ten facets lit from the upper left, with glitter and a glow behind."""
    # glow behind
    glow_dot(ctx, x, y, R * 3.6, (1, 0.74, 0.34), 0.42)
    glow_dot(ctx, x, y, R * 1.7, (1, 0.88, 0.58), 0.55)
    Ri = R * 0.43
    vs = []
    for i in range(10):
        a = -math.pi / 2 + rot + i * math.pi / 5
        rr = R if i % 2 == 0 else Ri
        vs.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
    hc = R * 0.42
    for i in range(10):
        p1, p2 = vs[i], vs[(i + 1) % 10]
        a = (p1[0] - x, p1[1] - y, -hc)
        b = (p2[0] - x, p2[1] - y, -hc)
        n = norm(cross(a, b))
        if n[2] < 0:
            n = tuple(-v for v in n)
        lit = max(0, dot(n, LIGHT))
        spec = lit ** 14
        base = mix((0.55, 0.34, 0.08), (1.0, 0.80, 0.38), lit ** 1.1)
        top = lighten(base, 0.45 + 0.5 * spec)
        g = cairo.LinearGradient(x, y, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
        g.add_color_stop_rgb(0, *shade(top, k))
        g.add_color_stop_rgb(1, *shade(base, 0.85 * k))
        ctx.set_source(g)
        ctx.move_to(x, y)
        ctx.line_to(*p1)
        ctx.line_to(*p2)
        ctx.close_path()
        ctx.fill_preserve()
        ctx.set_source_rgba(1, 0.9, 0.6, 0.25)
        ctx.set_line_width(0.8)
        ctx.stroke()
    # ridges catch the light
    ctx.set_line_width(1.6)
    for i in range(0, 10, 2):
        ctx.set_source_rgba(1, 0.95, 0.75, 0.75)
        ctx.move_to(x, y)
        ctx.line_to(*vs[i])
        ctx.stroke()
    rnd = random.Random(5)
    for i in range(140):
        a = rnd.uniform(0, 6.28)
        rr = R * 0.8 * math.sqrt(rnd.random())
        ctx.set_source_rgba(1, 0.97, 0.85, rnd.uniform(0.2, 0.9))
        ctx.arc(x + math.cos(a) * rr * (0.6 if (a % 1.25) > 0.6 else 1), y + math.sin(a) * rr * 0.9, rnd.uniform(0.4, 1.3), 0, 6.3)
        ctx.fill()


def bow(ctx, x, y, s, k=1.0):
    """A red satin bow: two loops, a knot and two tails."""
    base = (0.52, 0.02, 0.07)
    def satin(gx0, gy0, gx1, gy1, kk):
        g = cairo.LinearGradient(gx0, gy0, gx1, gy1)
        g.add_color_stop_rgb(0, *shade(base, 0.35 * kk))
        g.add_color_stop_rgb(0.35, *lighten(shade(base, 1.2 * kk), 0.2))
        g.add_color_stop_rgb(0.55, *shade(base, 0.95 * kk))
        g.add_color_stop_rgb(1, *shade(base, 0.3 * kk))
        return g
    for sgn in (-1, 1):
        kk = k * (1.08 if sgn < 0 else 0.88)
        # tail
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(sgn, 1)
        ctx.set_source(satin(0, s * 0.1, s * 0.5, s * 0.2, kk * 0.9))
        ctx.move_to(s * 0.02, s * 0.05)
        ctx.curve_to(s * 0.25, s * 0.35, s * 0.15, s * 0.7, s * 0.42, s * 1.1)
        ctx.line_to(s * 0.62, s * 0.98)
        ctx.curve_to(s * 0.4, s * 0.62, s * 0.42, s * 0.3, s * 0.12, s * 0.02)
        ctx.close_path()
        ctx.fill()
        # loop
        ctx.set_source(satin(0, -s * 0.45, 0, s * 0.25, kk))
        ctx.move_to(0, 0)
        ctx.curve_to(s * 0.25, -s * 0.75, s * 1.15, -s * 0.72, s * 1.0, -s * 0.02)
        ctx.curve_to(s * 0.92, s * 0.3, s * 0.4, s * 0.3, 0, 0)
        ctx.close_path()
        ctx.fill()
        # inner shadow of the loop
        ctx.set_source_rgba(0.12, 0, 0.02, 0.38)
        ctx.move_to(s * 0.12, -s * 0.03)
        ctx.curve_to(s * 0.4, -s * 0.38, s * 0.8, -s * 0.38, s * 0.74, -s * 0.08)
        ctx.curve_to(s * 0.66, s * 0.02, s * 0.4, s * 0.04, s * 0.14, -s * 0.03)
        ctx.close_path()
        ctx.fill()
        # sheen on the outer curve
        ctx.set_source_rgba(1, 0.55, 0.55, 0.28 * kk)
        ctx.set_line_width(s * 0.035)
        ctx.move_to(s * 0.15, -s * 0.22)
        ctx.curve_to(s * 0.4, -s * 0.46, s * 0.8, -s * 0.44, s * 0.9, -s * 0.18)
        ctx.stroke()
        ctx.restore()
    # knot
    g = cairo.RadialGradient(x - s * 0.04, y - s * 0.05, 0, x, y, s * 0.17)
    g.add_color_stop_rgb(0, *lighten(shade(base, 1.2 * k), 0.15))
    g.add_color_stop_rgb(1, *shade(base, 0.45 * k))
    ctx.set_source(g)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 1.15)
    ctx.arc(0, 0, s * 0.15, 0, 6.3)
    ctx.restore()
    ctx.fill()


def build_tree(cx, y0, height, slope, seed=7, sprays=6200, lights=1100):
    t = Tree(cx, y0, height, slope, seed=seed)
    t.place_sprays(sprays)
    # a fuller crown
    for i in range(260):
        h = t.rng.uniform(0.0, 0.13)
        th = t.rng.uniform(-math.pi, math.pi)
        rf = t.rng.uniform(0.4, 1.15)
        x, y, z = t.pos(h, th, rf)
        t.items.append((z, 'spray', (max(h, 0.03), th, rf, x, y)))
    t.place_lights(lights)
    t.place_spaced(84, 'orn', lambda h: 15 + 31 * h + t.rng.uniform(-2, 6), hr=(0.07, 1.02), cmin=-0.3, rfr=(0.9, 0.99), sep=1.05)
    t.place_spaced(9, 'flower', lambda h: 46 + 58 * h, hr=(0.16, 0.95), cmin=0.35, rfr=(1.02, 1.07), sep=1.5)
    t.place_spaced(85, 'pick', lambda h: 34 + 46 * h, hr=(0.04, 1.02), cmin=-0.2, rfr=(1.0, 1.08), sep=0.5)
    t.ribbon()
    return t
