"""Shared helpers for the Noel template art: cairo <-> numpy, blur, bloom, grain, saving."""
import math, random
import numpy as np
import cv2
import cairocffi as cairo

W, H = 1080, 1920


def surface(w=W, h=H):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h)
    return s, cairo.Context(s)


def to_np(s):
    """BGRA premultiplied uint8 array (copy)."""
    s.flush()
    w, h, st = s.get_width(), s.get_height(), s.get_stride()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(h, st // 4, 4)[:, :w].copy()
    return a


def unpremul(bgra):
    a = bgra[..., 3:4].astype(np.float32) / 255.0
    rgb = bgra[..., :3].astype(np.float32)
    out = np.where(a > 0, rgb / np.maximum(a, 1e-6), 0)
    return np.dstack([np.clip(out, 0, 255).astype(np.uint8), bgra[..., 3]])


def over(dst, src):
    """Composite premultiplied BGRA src over premultiplied BGRA dst (float math, returns uint8)."""
    a = src[..., 3:4].astype(np.float32) / 255.0
    out = src.astype(np.float32) + dst.astype(np.float32) * (1 - a)
    return np.clip(out, 0, 255).astype(np.uint8)


def add(dst_bgr, glow_bgr, k=1.0):
    return cv2.addWeighted(dst_bgr, 1.0, glow_bgr, k, 0)


def screen(a, b):
    af = a.astype(np.float32) / 255
    bf = b.astype(np.float32) / 255
    return np.clip((1 - (1 - af) * (1 - bf)) * 255, 0, 255).astype(np.uint8)


def blur(img, sigma):
    if sigma <= 0:
        return img
    if sigma > 6:
        # wide blurs at quarter size
        h, w = img.shape[:2]
        sm = cv2.resize(img, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
        sm = cv2.GaussianBlur(sm, (0, 0), sigma / 4)
        return cv2.resize(sm, (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(img, (0, 0), sigma)


def bloom(bgr, thresh=200, sigmas=(4, 12, 32), k=(0.55, 0.45, 0.35)):
    """Glow from the brightest parts, as a lens would."""
    lum = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    mask = np.clip((lum.astype(np.float32) - thresh) / (255 - thresh), 0, 1)[..., None]
    bright = (bgr.astype(np.float32) * mask).astype(np.uint8)
    out = bgr
    for s, kk in zip(sigmas, k):
        out = cv2.addWeighted(out, 1.0, blur(bright, s), kk, 0)
    return out


def grain(bgr, amount=6, seed=1):
    rng = np.random.default_rng(seed)
    n = rng.normal(0, amount, bgr.shape[:2]).astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), 0.6)
    out = bgr.astype(np.float32) + n[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


def vignette(bgr, strength=0.45, cx=0.5, cy=0.5, power=2.2):
    h, w = bgr.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((x / w - cx) / 0.75) ** 2 + ((y / h - cy) / 0.95) ** 2)
    m = 1 - strength * np.clip(d, 0, 1.4) ** power
    return np.clip(bgr.astype(np.float32) * m[..., None], 0, 255).astype(np.uint8)


def save_webp(path, img, q=84):
    if img.shape[2] == 4:
        cv2.imwrite(path, img, [cv2.IMWRITE_WEBP_QUALITY, q])
    else:
        cv2.imwrite(path, img, [cv2.IMWRITE_WEBP_QUALITY, q])


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def clamp01(v):
    return max(0.0, min(1.0, v))


def shade(c, k):
    return tuple(clamp01(x * k) for x in c)


def lighten(c, k):
    return tuple(clamp01(x + (1 - x) * k) for x in c)


def bokeh(ctx, x, y, r, col, a=0.6, ring=0.25):
    """An out-of-focus light: a soft disc with a slightly brighter rim."""
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *col, a * 0.75)
    g.add_color_stop_rgba(0.78, *col, a * 0.85)
    g.add_color_stop_rgba(0.9, *lighten(col, 0.3), a * (0.85 + ring))
    g.add_color_stop_rgba(1, *col, 0)
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.fill()


def glow_dot(ctx, x, y, r, col, a=1.0):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *col, a)
    g.add_color_stop_rgba(0.25, *col, a * 0.55)
    g.add_color_stop_rgba(1, *col, 0)
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.fill()
