"""Round thumbnails for the detail cards: the tree, a fire in the hearth, a velvet bow, wrapped gifts."""
import math, random
import numpy as np, cv2
import cairocffi as cairo
from util import *
from tree import sphere, bow, GOLD, RED, CHAMPAGNE, WINE
from mantel import garland, glossy_holly, berry_cluster

S = 360

def finish(img, bl=0):
    img = bloom(img, thresh=200, sigmas=(2, 6, 16), k=(0.5, 0.4, 0.35))
    img = vignette(img, 0.35)
    return grain(img, 4)

def bg_bokeh(ctx, rnd, base=(0.2, 0.02, 0.04), n=26):
    g = cairo.RadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.75)
    g.add_color_stop_rgb(0, *lighten(base, 0.12))
    g.add_color_stop_rgb(1, *shade(base, 0.5))
    ctx.set_source(g)
    ctx.paint()
    for i in range(n):
        bokeh(ctx, rnd.uniform(0, S), rnd.uniform(0, S), rnd.uniform(8, 24), (1, rnd.uniform(0.6, 0.8), 0.35), rnd.uniform(0.15, 0.45))

def hearth():
    rnd = random.Random(4)
    s, c = surface(S, S)
    c.set_source_rgb(0.1, 0.03, 0.02); c.paint()
    # stone arch and dark firebox
    c.set_source_rgb(0.26, 0.12, 0.07)
    c.rectangle(0, 60, S, S); c.fill()
    c.set_source_rgb(0.04, 0.015, 0.01)
    c.move_to(60, S); c.line_to(60, 190); c.arc(180, 190, 120, math.pi, 2 * math.pi); c.line_to(300, S); c.close_path(); c.fill()
    g = cairo.RadialGradient(180, 300, 10, 180, 300, 190)
    g.add_color_stop_rgba(0, 1, 0.55, 0.15, 0.95); g.add_color_stop_rgba(0.5, 0.8, 0.25, 0.05, 0.5); g.add_color_stop_rgba(1, 0.2, 0.04, 0.01, 0)
    c.set_source(g); c.move_to(60, S); c.line_to(60, 190); c.arc(180, 190, 120, math.pi, 2 * math.pi); c.line_to(300, S); c.close_path(); c.fill()
    for (x, y, w, h, a) in ((100, 300, 170, 30, -0.1), (110, 318, 150, 32, 0.12)):
        c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(a)
        g = cairo.LinearGradient(0, -h / 2, 0, h / 2)
        g.add_color_stop_rgb(0, 0.4, 0.18, 0.07); g.add_color_stop_rgb(1, 0.06, 0.02, 0.01)
        c.set_source(g); c.rectangle(-w / 2, -h / 2, w, h); c.fill(); c.restore()
    for i in range(22):
        x = rnd.uniform(105, 255); hgt = rnd.uniform(40, 150) * (1 - abs(x - 180) / 110); fw = rnd.uniform(10, 22); y = 305
        for kk, col, a in ((1.0, (0.95, 0.32, 0.05), 0.75), (0.7, (1, 0.62, 0.15), 0.85), (0.4, (1, 0.92, 0.6), 0.95)):
            c.set_source_rgba(*col, a)
            c.move_to(x, y - hgt * kk)
            c.curve_to(x + fw * kk, y - hgt * 0.4 * kk, x + fw * 0.9 * kk, y, x, y + 4)
            c.curve_to(x - fw * 0.9 * kk, y, x - fw * kk, y - hgt * 0.4 * kk, x, y - hgt * kk)
            c.fill()
    img = blur(to_np(s)[..., :3], 1.6)
    s2, c2 = surface(S, S)
    for i in range(18):
        bokeh(c2, rnd.uniform(80, 280), rnd.uniform(140, 300), rnd.uniform(4, 10), (1, rnd.uniform(0.5, 0.75), 0.2), rnd.uniform(0.3, 0.7))
    from room import pine_bough
    for i in range(3):
        pine_bough(c2, -30, 40 + i * 12, S + 30, 30 + i * 10, 34, rnd, 0.7, 2.4)
    for i in range(7):
        glow_dot(c2, rnd.uniform(10, S - 10), rnd.uniform(20, 60), 14, (1, 0.75, 0.35), 0.8)
        glow_dot(c2, rnd.uniform(10, S - 10), rnd.uniform(20, 60), 4, (1, 0.95, 0.8), 1)
    img = cv2.add(img, to_np(s2)[..., :3]) if False else over(np.dstack([img, np.full(img.shape[:2], 255, np.uint8)]), to_np(s2))[..., :3]
    return finish(img)

def velvet_bow():
    rnd = random.Random(8)
    s, c = surface(S, S)
    bg_bokeh(c, rnd, (0.12, 0.02, 0.03))
    bow(c, S / 2, S * 0.5, 150, 1.05)
    for i in range(60):
        c.set_source_rgba(1, 0.88, 0.55, rnd.uniform(0.3, 0.9))
        c.arc(rnd.uniform(0, S), rnd.uniform(0, S), rnd.uniform(0.6, 1.8), 0, 6.3); c.fill()
    return finish(to_np(s)[..., :3])

def box(c, x, y, w, h, d, col, ribbon=GOLD, k=1.0):
    """A wrapped box seen slightly from above: front, side and lid, with a ribbon each way."""
    front = shade(col, 0.85 * k); side = shade(col, 0.55 * k); top = lighten(shade(col, 1.05 * k), 0.12)
    g = cairo.LinearGradient(x, y, x + w, y + h)
    g.add_color_stop_rgb(0, *lighten(front, 0.12)); g.add_color_stop_rgb(1, *shade(front, 0.7))
    c.set_source(g); c.rectangle(x, y, w, h); c.fill()
    c.set_source_rgb(*side); c.move_to(x + w, y); c.line_to(x + w + d, y - d * 0.6); c.line_to(x + w + d, y + h - d * 0.6); c.line_to(x + w, y + h); c.close_path(); c.fill()
    c.set_source_rgb(*top); c.move_to(x, y); c.line_to(x + d, y - d * 0.6); c.line_to(x + w + d, y - d * 0.6); c.line_to(x + w, y); c.close_path(); c.fill()
    rb = w * 0.14
    g = cairo.LinearGradient(x + w / 2 - rb / 2, 0, x + w / 2 + rb / 2, 0)
    g.add_color_stop_rgb(0, *shade(ribbon, 0.6 * k)); g.add_color_stop_rgb(0.5, *lighten(shade(ribbon, k), 0.3)); g.add_color_stop_rgb(1, *shade(ribbon, 0.55 * k))
    c.set_source(g); c.rectangle(x + w / 2 - rb / 2, y, rb, h); c.fill()
    c.set_source_rgb(*shade(ribbon, 0.7 * k)); c.move_to(x + w + d * 0.5 - rb * 0.3, y - d * 0.3); c.line_to(x + w + d * 0.5 + rb * 0.3, y - d * 0.3 - rb * 0.2)
    c.line_to(x + w + d * 0.5 + rb * 0.3, y + h - d * 0.3 - rb * 0.2); c.line_to(x + w + d * 0.5 - rb * 0.3, y + h - d * 0.3); c.close_path(); c.fill()
    # bow on the lid
    bx, by = x + w / 2 + d / 2, y - d * 0.3
    for sgn in (-1, 1):
        g = cairo.LinearGradient(bx, by - rb * 1.5, bx, by + rb * 0.5)
        g.add_color_stop_rgb(0, *lighten(shade(ribbon, k), 0.35)); g.add_color_stop_rgb(1, *shade(ribbon, 0.5 * k))
        c.set_source(g)
        c.move_to(bx, by); c.curve_to(bx + sgn * rb * 1.2, by - rb * 2.2, bx + sgn * rb * 3.2, by - rb * 1.4, bx + sgn * rb * 2.4, by - rb * 0.1)
        c.curve_to(bx + sgn * rb * 2.0, by + rb * 0.5, bx + sgn * rb * 0.6, by + rb * 0.3, bx, by); c.fill()
    c.set_source_rgb(*shade(ribbon, 0.8 * k)); c.arc(bx, by, rb * 0.5, 0, 6.3); c.fill()

def gifts():
    rnd = random.Random(12)
    s, c = surface(S, S)
    bg_bokeh(c, rnd, (0.16, 0.025, 0.04))
    box(c, 30, 170, 150, 150, 60, (0.62, 0.04, 0.08), GOLD)
    box(c, 175, 205, 130, 115, 50, (0.82, 0.64, 0.3), (0.62, 0.04, 0.08))
    box(c, 110, 255, 120, 95, 40, (0.85, 0.78, 0.62), (0.62, 0.04, 0.08))
    for i in range(70):
        c.set_source_rgba(1, 0.88, 0.55, rnd.uniform(0.3, 0.9))
        c.arc(rnd.uniform(0, S), rnd.uniform(0, S), rnd.uniform(0.6, 1.8), 0, 6.3); c.fill()
    berry_cluster(c, 320, 330, 12, 6, rnd)
    glossy_holly(c, 300, 330, 70, -0.6, 0.9, 0.3)
    return finish(to_np(s)[..., :3])

if __name__ == '__main__':
    cv2.imwrite('out/th_hearth.jpg', hearth())
    cv2.imwrite('out/th_bow.jpg', velvet_bow())
    cv2.imwrite('out/th_gifts.jpg', gifts())
    cover = cv2.imread('out/cover.jpg')
    tree = cv2.resize(cover[640:1160, 280:800], (S, S), interpolation=cv2.INTER_AREA)
    cv2.imwrite('out/th_tree.jpg', tree)
    row = cv2.hconcat([cv2.imread('out/th_tree.jpg'), cv2.imread('out/th_hearth.jpg'), cv2.imread('out/th_bow.jpg'), cv2.imread('out/th_gifts.jpg')])
    cv2.imwrite('out/thumbs.jpg', row)
