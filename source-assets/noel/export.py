import os, json, cv2, numpy as np
from envelope import build
from mantel import mantel_scene
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'scenes', 'noel')
os.makedirs(OUT, exist_ok=True)
q = [cv2.IMWRITE_WEBP_QUALITY, 80]
back, flap, inside, closed = build()
cv2.imwrite(f'{OUT}/env-back.webp', back, q)
cv2.imwrite(f'{OUT}/env-flap.webp', flap, [cv2.IMWRITE_WEBP_QUALITY, 84])
cv2.imwrite(f'{OUT}/env-flap-in.webp', inside, q)
cv2.imwrite(f'{OUT}/cover.webp', cv2.imread('out/cover.jpg'), q)
cv2.imwrite(f'{OUT}/mantel.webp', mantel_scene(), q)
for n in ('tree', 'hearth', 'bow', 'gifts'):
    cv2.imwrite(f'{OUT}/th-{n}.webp', cv2.imread(f'out/th_{n}.jpg'), q)
for f in sorted(os.listdir(OUT)):
    im = cv2.imread(f'{OUT}/{f}', cv2.IMREAD_UNCHANGED)
    print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB', im.shape)
print('twinkling lights for lib/templates.ts (fx.glints):', open('out/cover_lights.json').read())
