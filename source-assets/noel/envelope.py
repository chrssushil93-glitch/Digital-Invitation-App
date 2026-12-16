"""The envelope: velvet burgundy paper embossed with pine, holly and berries, a gold wax seal with a star
in relief, and a gold-patterned liner seen when the flap lifts. Emboss and seal are lit from height maps.

Files (1080 x 1920 unless noted):
  env-back.webp   the open envelope: liner above, the pocket (side and bottom flaps) below
  env-flap.webp   the flap's outside with the seal, transparent around it (1080 x FLAP_H)
  env-flap-in.webp  the flap's inside as seen once it has flipped up (apex at the top)
"""
import math, random
import numpy as np
import cv2
import cairocffi as cairo
from util import *

APEX = (540, 900)
SIDE_Y = 450
POCKET_TOP = 1040
POCKET_SIDE_Y = 1480
SEAL_R = 178
FLAP_H = 1120

PAPER = np.array([0.37, 0.045, 0.095])  # rgb 0..1
LINER = np.array([0.13, 0.018, 0.035])
LIGHT = np.array([-0.55, -0.62, 0.56])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def mask_poly(pts, w=W, h=H):
    s = cairo.ImageSurface(cairo.FORMAT_A8, w, h)
    c = cairo.Context(s)
    c.move_to(*pts[0])
    for p in pts[1:]:
        c.line_to(*p)
    c.close_path()
    c.fill()
    s.flush()
    st = s.get_stride()
    return np.frombuffer(s.get_data(), np.uint8).reshape(h, st)[:, :w].astype(np.float32) / 255


def a8(draw, w=W, h=H):
    s = cairo.ImageSurface(cairo.FORMAT_A8, w, h)
    c = cairo.Context(s)
    draw(c)
    s.flush()
    st = s.get_stride()
    return np.frombuffer(s.get_data(), np.uint8).reshape(h, st)[:, :w].astype(np.float32) / 255


def normals(hgt, scale):
    dx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3) * scale
    dy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3) * scale
    n = np.dstack([-dx, -dy, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n


def lambert(n):
    flat = float(LIGHT[2])
    return (n @ LIGHT) / flat  # 1.0 on flat paper


def paper_texture(seed, w=W, h=H):
    rng = np.random.default_rng(seed)
    fine = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 0.7)
    mid = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 3)
    low = cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (h // 16, w // 16)).astype(np.float32), (0, 0), 2), (w, h))
    # velvet: a soft nap that runs mostly one way
    nap = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=0.6, sigmaY=4)
    return 1 + 0.06 * fine + 0.05 * mid + 0.09 * low / (np.abs(low).max() + 1e-6) + 0.05 * nap


# ---------------------------------------------------------------------- embossed motifs

def sprig(c, x, y, L, ang, rnd, needle=1.0):
    """A fir frond as an engraver draws it: a tapering stem, needles at an even slant, curving forward."""
    c.save()
    c.translate(x, y)
    c.rotate(ang)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    bend = rnd.uniform(-0.1, 0.1)
    n = max(14, int(L / 7.5))
    ts = np.linspace(0, 1, n)
    pts = [(L * t, L * bend * math.sin(t * math.pi)) for t in ts]
    for i in range(len(pts) - 1):
        c.set_line_width(max(1.3, L * 0.013 * (1 - ts[i] * 0.75)))
        c.move_to(*pts[i])
        c.line_to(*pts[i + 1])
        c.stroke()
    slant = rnd.uniform(0.68, 0.8)
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        t = ts[i]
        tang = math.atan2(pts[i + 1][1] - pts[i - 1][1], pts[i + 1][0] - pts[i - 1][0])
        nl = L * 0.12 * (1 - 0.62 * t) * (0.9 + 0.2 * math.sin(i * 1.7))
        c.set_line_width(max(1.0, L * 0.0048) * needle)
        for sgn in (-1, 1):
            a = tang + sgn * slant
            c.move_to(px, py)
            c.curve_to(px + math.cos(a) * nl * 0.45, py + math.sin(a) * nl * 0.45,
                       px + math.cos(a - sgn * 0.18) * nl * 0.85, py + math.sin(a - sgn * 0.18) * nl * 0.85,
                       px + math.cos(a - sgn * 0.3) * nl, py + math.sin(a - sgn * 0.3) * nl)
            c.stroke()
    # the frond ends in a short point of needles
    tx, ty = pts[-1]
    c.set_line_width(max(1.0, L * 0.0045))
    for a in (-0.35, 0, 0.35):
        c.move_to(tx, ty)
        c.line_to(tx + math.cos(a) * L * 0.035, ty + math.sin(a) * L * 0.035)
    c.stroke()
    c.restore()


def holly(c, x, y, s, ang):
    """A holly leaf: a long oval whose edge is scalloped between sharp spines."""
    c.save()
    c.translate(x, y)
    c.rotate(ang)
    n = 4
    width = lambda t: s * 0.25 * math.sin(math.pi * min(1, max(0, t))) ** 0.8
    tips_top = [(s * (i + 0.5) / n, -width((i + 0.5) / n) * 1.18) for i in range(n)]
    tips_bot = [(s * (i + 0.5) / n, width((i + 0.5) / n) * 1.18) for i in range(n)]
    c.move_to(0, 0)
    prev = (0, 0)
    for (tx, ty) in tips_top + [(s, 0)]:
        mx = (prev[0] + tx) / 2
        c.curve_to(mx - s * 0.02, ty * 0.45, mx + s * 0.02, ty * 0.45, tx, ty)
        prev = (tx, ty)
    for (tx, ty) in list(reversed(tips_bot)) + [(0, 0)]:
        mx = (prev[0] + tx) / 2
        c.curve_to(mx + s * 0.02, ty * 0.45 if ty else prev[1] * 0.45, mx - s * 0.02, ty * 0.45 if ty else prev[1] * 0.45, tx, ty)
        prev = (tx, ty)
    c.close_path()
    c.fill()
    c.restore()


def berries(c, x, y, r, n, rnd):
    for i in range(n):
        a = rnd.uniform(0, 6.28)
        rr = r * 2.0 * math.sqrt(rnd.random())
        c.arc(x + math.cos(a) * rr, y + math.sin(a) * rr, r * rnd.uniform(0.85, 1.1), 0, 6.3)
        c.fill()


def dome(mask, k=1.0, p=0.55):
    m8 = (mask > 0.5).astype(np.uint8)
    d = cv2.distanceTransform(m8, cv2.DIST_L2, 5).astype(np.float32)
    mx = max(d.max(), 1)
    return ((np.clip(d / 9.0, 0, 1) ** p) * k).astype(np.float32)


def emboss_map(seed=2):
    """Height map of the blind-embossed spray: pine, holly and berries top right and bottom left."""
    rnd = random.Random(seed)
    sprigs_tr = ((1130, -30, 600, 2.42), (1120, 150, 440, 2.78), (990, -70, 400, 2.02), (1150, 330, 300, 3.02))
    sprigs_bl = ((-70, 1990, 640, -0.72), (-50, 1790, 470, -0.42), (120, 2010, 430, -1.12), (-90, 1630, 300, -0.12))
    leaves = ((905, 175, 130, 2.6), (935, 240, 112, 1.75), (880, 105, 104, 3.35),
              (190, 1745, 130, -0.55), (160, 1680, 112, -1.4), (245, 1800, 104, 0.25))
    def needles(c):
        c.set_source_rgba(1, 1, 1, 1)
        for group in (sprigs_tr, sprigs_bl):
            for (x, y, L, a) in group:
                sprig(c, x, y, L, a, rnd)
                for k in range(4):
                    t = rnd.uniform(0.25, 0.85)
                    sx, sy = x + math.cos(a) * L * t, y + math.sin(a) * L * t
                    sprig(c, sx, sy, L * rnd.uniform(0.26, 0.4), a + rnd.choice((-1, 1)) * rnd.uniform(0.45, 0.8), rnd)
    def leafs(c):
        c.set_source_rgba(1, 1, 1, 1)
        for (x, y, s, a) in leaves:
            holly(c, x, y, s, a)
    def bers(c):
        c.set_source_rgba(1, 1, 1, 1)
        berries(c, 912, 205, 13, 5, rnd)
        berries(c, 180, 1770, 13, 5, rnd)
    nm = a8(needles)
    h = cv2.GaussianBlur(nm, (0, 0), 1.1) * 0.7 + cv2.GaussianBlur(nm, (0, 0), 3.5) * 0.45
    lm = a8(leafs)
    lh = dome(lm, 1.0, 0.6)
    # midribs pressed into each leaf
    def ribs(c):
        c.set_source_rgba(1, 1, 1, 1)
        c.set_line_width(2.2)
        for (x, y, s, a) in leaves:
            c.move_to(x, y)
            c.line_to(x + math.cos(a) * s * 0.92, y + math.sin(a) * s * 0.92)
        c.stroke()
    rib = cv2.GaussianBlur(a8(ribs), (0, 0), 1.2)
    lh = lh - rib * 0.5 * (lm > 0.5)
    bh = dome(a8(bers), 1.15, 0.5)
    hgt = np.maximum(h * (1 - (lm > 0.5)), 0) + lh + bh
    return cv2.GaussianBlur(hgt.astype(np.float32), (0, 0), 1.0)


# ---------------------------------------------------------------------- the seal

def seal(R=SEAL_R, seed=4):
    """The gold wax seal as premultiplied BGRA, size 2.6R square, with its drop shadow."""
    rnd = random.Random(seed)
    S = int(R * 2.6)
    cx = cy = S / 2
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    dx, dy = x - cx, y - cy
    r = np.sqrt(dx * dx + dy * dy)
    th = np.arctan2(dy, dx)
    rough = np.zeros_like(th)
    for k, (f, a) in enumerate(((3, 0.025), (5, 0.02), (7, 0.016), (9, 0.012), (13, 0.009), (19, 0.006))):
        rough += a * np.sin(f * th + rnd.uniform(0, 6.28))
    # two drips where the wax ran
    for (da, dl) in ((2.25, 0.07), (5.2, 0.05)):
        rough += dl * np.exp(-((np.angle(np.exp(1j * (th - da)))) / 0.16) ** 2)
    edge = R * (1 + rough)
    blob = np.clip((edge - r) / 26, 0, 1)
    hgt = blob ** 0.5 * 0.9
    cut = np.clip((edge - r) / 1.6, 0, 1)
    # the stamp's raised rim and sunken field
    rim = np.exp(-((r - 0.83 * R) / (0.045 * R)) ** 2) * 0.32
    field = (r < 0.79 * R).astype(np.float32)
    field = cv2.GaussianBlur(field, (0, 0), 2.5)
    rng = np.random.default_rng(seed)
    hammer = cv2.GaussianBlur(rng.normal(0, 1, (S, S)).astype(np.float32), (0, 0), 2.2) * 0.035
    hgt = hgt + rim - 0.16 * field + hammer * field
    # motif in relief: a star with holly and berries around it
    def motif(c):
        c.set_source_rgba(1, 1, 1, 1)
        for (a, s) in ((2.55, 0.36), (0.59, 0.36)):
            holly(c, cx + math.cos(a) * R * 0.06, cy + R * 0.3 + math.sin(a) * R * 0.04, R * s, a)
        berries(c, cx, cy + R * 0.36, R * 0.05, 3, rnd)
        # a ring of dots inside the rim
        for i in range(44):
            a = i / 44 * 2 * math.pi
            c.arc(cx + math.cos(a) * R * 0.71, cy + math.sin(a) * R * 0.71, R * 0.014, 0, 6.3)
            c.fill()
    m = a8(motif, S, S)
    m = cv2.GaussianBlur(m, (0, 0), 1.3)
    # the star's facets: a ridge from the centre to each point
    # a faceted star: height rises along each ray to a raised centre
    sr = R * 0.46
    scy = cy - R * 0.08
    ang = np.arctan2(y - scy, x - cx) + math.pi / 2
    seg = (ang % (2 * math.pi / 5)) - math.pi / 5  # angle from the nearest ray
    rr = np.sqrt((x - cx) ** 2 + (y - scy) ** 2)
    # star outline radius at this angle (between point and notch)
    t = np.abs(seg) / (math.pi / 5)
    rad = sr * (1 - t) + sr * 0.42 * t
    rad = 1 / ((1 - t) / sr + t / (sr * 0.5))
    inside = (rr < rad).astype(np.float32)
    star_h = inside * (1 - rr / (rad + 1e-3)) * (1 - 0.65 * t) * 0.5
    star_h = cv2.GaussianBlur(star_h.astype(np.float32), (0, 0), 0.9)
    hgt = hgt + m * 0.2 + star_h
    hgt *= cut > 0
    n = normals(cv2.GaussianBlur(hgt.astype(np.float32), (0, 0), 0.8), 8.5)
    L = LIGHT
    diff = np.clip(n @ L, 0, 1)
    half = L + np.array([0, 0, 1.0])
    half /= np.linalg.norm(half)
    spec = np.clip(n @ half, 0, 1) ** 38
    ao = np.clip(1 - 2.2 * np.maximum(0, cv2.GaussianBlur(hgt, (0, 0), 6) - hgt), 0.35, 1)
    dark = np.array([0.17, 0.09, 0.02])
    mid = np.array([0.62, 0.42, 0.13])
    lite = np.array([0.98, 0.84, 0.50])
    d3 = diff[..., None]
    col = np.where(d3 < 0.6, dark + (mid - dark) * (d3 / 0.6), mid + (lite - mid) * ((d3 - 0.6) / 0.4))
    col = col * ao[..., None] + spec[..., None] * np.array([1.0, 0.95, 0.8]) * 0.9
    # fine metallic speckle
    col *= (1 + cv2.GaussianBlur(rng.normal(0, 1, (S, S)).astype(np.float32), (0, 0), 0.6)[..., None] * 0.06)
    col = np.clip(col, 0, 1)
    alpha = cut
    rgb8 = (col[..., ::-1] * 255).astype(np.float32)
    # shadow
    sh = cv2.GaussianBlur(np.roll(np.roll(alpha, 14, 0), 9, 1), (0, 0), 11) * 0.75
    out_a = alpha + sh * (1 - alpha)
    out = np.dstack([rgb8 * alpha[..., None], out_a * 255])
    return np.clip(out, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------------- assembling


def shade_paper(base_rgb, tex, emb_shading):
    col = base_rgb[None, None, :] * tex[..., None] * emb_shading[..., None]
    return np.clip(col, 0, 1)


def liner():
    """Inside of the envelope: deep burgundy printed with a fine gold lattice of stars and sprigs."""
    s, c = surface()
    c.set_source_rgb(*LINER)
    c.paint()
    rnd = random.Random(8)
    step = 120
    for row in range(-1, H // step + 2):
        for col in range(-1, W // step + 2):
            x = col * step + (step / 2 if row % 2 else 0)
            y = row * step * 0.9
            c.set_source_rgba(0.78, 0.58, 0.25, 0.55)
            c.set_line_width(1.6)
            # a small four-point star
            r1, r2 = 14, 4
            c.move_to(x, y - r1)
            for i in range(8):
                a = -math.pi / 2 + (i + 1) * math.pi / 4
                rr = r1 if (i + 1) % 2 == 0 else r2
                c.line_to(x + math.cos(a) * rr, y + math.sin(a) * rr)
            c.close_path()
            c.fill()
            # a lattice of fine diagonal lines
            c.set_source_rgba(0.78, 0.58, 0.25, 0.22)
            c.move_to(x, y + 22)
            c.line_to(x + step / 2 - 22, y + step * 0.45)
            c.move_to(x, y + 22)
            c.line_to(x - step / 2 + 22, y + step * 0.45)
            c.stroke()
    img = to_np(s)[..., 2::-1].astype(np.float32) / 255  # cairo gives BGR; the paper maths is RGB
    tex = paper_texture(21)
    return np.clip(img * tex[..., None], 0, 1)


def build():
    tex = paper_texture(3)
    emb = emboss_map()
    n = normals(emb, 2.4)
    emb_sh = 1 + 0.8 * (lambert(n) - 1)
    emb_sh *= 1 - 0.06 * emb  # pressed areas hold a touch more colour
    flap_poly = [(0, 0), (W, 0), (W, SIDE_Y), APEX, (0, SIDE_Y)]
    bottom_poly = [(0, POCKET_SIDE_Y), (540, POCKET_TOP), (W, POCKET_SIDE_Y), (W, H), (0, H)]
    left_poly = [(0, 190), (540, 720), (540, POCKET_TOP + 10), (0, POCKET_SIDE_Y + 40)]
    right_poly = [(W, 190), (540, 720), (540, POCKET_TOP + 10), (W, POCKET_SIDE_Y + 40)]
    m_flap = mask_poly(flap_poly)
    m_bot = mask_poly(bottom_poly)
    m_left = mask_poly(left_poly)
    m_right = mask_poly(right_poly)

    yy0, xx0 = np.mgrid[0:H, 0:W].astype(np.float32)
    fall = 1.12 - 0.3 * np.sqrt(((xx0 - 250) / W) ** 2 + ((yy0 - 300) / H) ** 2)
    paper = shade_paper(PAPER, tex * fall, emb_sh)
    # each flap catches the light a little differently
    side_l = paper * 1.04
    side_r = paper * 0.93
    bottom = paper * 0.98

    # ---- env-back: liner, side flaps, bottom flap over them
    back = liner()
    # the liner sits in shadow inside the envelope
    yy = np.arange(H, dtype=np.float32)[:, None]
    back *= np.clip(0.55 + 0.45 * (1 - yy / H), 0.4, 1)[..., None]
    def lay(dst, src, m, shadow_from=None):
        if shadow_from is not None:
            sh = cv2.GaussianBlur(shadow_from, (0, 0), 9)
            sh = np.roll(sh, 6, 0)
            dst = dst * (1 - 0.45 * sh * (1 - m))[..., None]
        return dst * (1 - m[..., None]) + src * m[..., None]
    back = lay(back, side_l, m_left, m_left)
    back = lay(back, side_r, m_right, m_right)
    back = lay(back, bottom, m_bot, m_bot)
    # crisp light on the bottom flap's folded edges
    def edge_line(img, p0, p1, col, a, wdt=2.0):
        e = a8(lambda c: (c.set_line_width(wdt), c.move_to(*p0), c.line_to(*p1), c.stroke()))
        e = cv2.GaussianBlur(e, (0, 0), 0.8)
        return img * (1 - a * e[..., None]) + np.array(col)[None, None, :] * a * e[..., None]
    back = edge_line(back, (0, POCKET_SIDE_Y), (540, POCKET_TOP), PAPER * 1.6, 0.5)
    back = edge_line(back, (540, POCKET_TOP), (W, POCKET_SIDE_Y), PAPER * 1.3, 0.4)
    back_bgr = (np.clip(back, 0, 1)[..., ::-1] * 255).astype(np.uint8)
    back_bgr = grain(back_bgr, 3, seed=5)

    # ---- env-flap: the flap outside, its lit edge, a soft shadow below, the seal at the apex
    fl = paper * 1.02
    sh = cv2.GaussianBlur(np.roll(m_flap, 10, 0), (0, 0), 12) * 0.55
    flap_rgb = fl * m_flap[..., None]
    fe = a8(lambda c: (c.set_line_width(2.4), c.move_to(0, SIDE_Y), c.line_to(*APEX), c.line_to(W, SIDE_Y), c.stroke()))
    fe = cv2.GaussianBlur(fe, (0, 0), 0.9) * m_flap
    flap_rgb = flap_rgb * (1 - 0.55 * fe[..., None]) + (PAPER * 1.9)[None, None, :] * 0.55 * fe[..., None]
    alpha = m_flap + sh * (1 - m_flap)
    flap = np.dstack([(np.clip(flap_rgb, 0, 1)[..., ::-1] * 255) * 1.0, alpha * 255])  # premultiplied (shadow is black)
    flap = np.clip(flap, 0, 255).astype(np.uint8)
    sl = seal()
    S = sl.shape[0]
    x0, y0 = int(APEX[0] - S / 2), int(APEX[1] - S / 2 + 8)
    region = flap[y0:y0 + S, x0:x0 + S]
    flap[y0:y0 + S, x0:x0 + S] = over(region, sl)
    flap = flap[:FLAP_H]

    # ---- env-flap-in: the flap's inside, flipped up once open
    inner = liner()[:FLAP_H] * 0.8
    m_in = m_flap[:FLAP_H]
    inside = np.dstack([np.clip(inner, 0, 1)[..., ::-1] * 255 * m_in[..., None], m_in * 255])
    inside = np.clip(inside, 0, 255).astype(np.uint8)[::-1].copy()

    # ---- the closed envelope, for previews and the gallery
    closed = np.dstack([back_bgr, np.full((H, W), 255, np.uint8)])
    fl_full = np.zeros((H, W, 4), np.uint8)
    fl_full[:FLAP_H] = flap
    closed = over(closed, fl_full)[..., :3]
    closed = vignette(closed, 0.3)
    return back_bgr, unpremul(flap), unpremul(inside), closed


if __name__ == '__main__':
    import time
    t0 = time.time()
    back, flap, inside, closed = build()
    cv2.imwrite('out/env_closed.jpg', closed, [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite('out/env_back.jpg', back, [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite('out/env_flap.png', flap)
    cv2.imwrite('out/env_flap_in.png', inside)
    print('done', time.time() - t0)
