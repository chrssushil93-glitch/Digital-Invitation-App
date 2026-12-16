import json, time
from util import *
from tree import *
from room import room_back, foreground

def tree_layer(cx=540, y0=800, height=1180, slope=0.46, seed=7):
    s, ctx = surface()
    T = build_tree(cx, y0, height, slope, seed=seed)
    T.draw(ctx)
    bow(ctx, cx, y0 + 18, 108)
    star(ctx, cx, y0 - 72, 102)
    return to_np(s), T

def compose(tree_bgra, T, top_dark=0.35):
    room = room_back()
    bg = np.dstack([room, np.full(room.shape[:2], 255, np.uint8)])
    img = over(bg, tree_bgra)[..., :3]
    gs, gctx = surface()
    for (x, y, vis, rf) in T.lights:
        glow_dot(gctx, x, y, 36, (1.0, 0.6, 0.2), 0.085 * vis)
    img = cv2.addWeighted(img, 1, blur(to_np(gs)[..., :3], 6), 0.9, 0)
    img = bloom(img, thresh=192, sigmas=(3, 10, 30), k=(0.6, 0.55, 0.5))
    top, bot = foreground()
    full = np.dstack([img, np.full(img.shape[:2], 255, np.uint8)])
    full = over(full, top)
    full = over(full, bot)
    img = full[..., :3]
    # a little darker where the lettering sits
    hgt = img.shape[0]
    ramp = np.ones(hgt, np.float32)
    ys = np.arange(hgt)
    ramp = 1 - top_dark * np.clip(1 - np.abs(ys - 380) / 420, 0, 1) ** 1.5
    img = (img.astype(np.float32) * ramp[:, None, None]).astype(np.uint8)
    img = vignette(img, 0.42, cy=0.55)
    img = grain(img, 5)
    return img

if __name__ == '__main__':
    t0 = time.time()
    tb, T = tree_layer()
    img = compose(tb, T)
    cv2.imwrite('out/cover.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    # the frontmost lights, for twinkling on the live card (artboard units, 900 wide)
    k = 900 / 1080
    front = sorted([l for l in T.lights if l[2] > 0.82 and l[3] > 0.96], key=lambda l: -l[2])
    import random
    random.Random(3).shuffle(front)
    pts = [[round(x * k), round(y * k)] for (x, y, v, rf) in front[:70]]
    json.dump(pts, open('out/cover_lights.json', 'w'))
    print('done', time.time() - t0, len(pts))
