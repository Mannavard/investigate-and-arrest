"""The lab's white coat: the overcoat (women) and the suit (men) already drawn, over a pale blue shirt. No stethoscope:
its people have no living patients. Writes parts/cloth_*_lab.png for build.py. Run: python lab/portraits/src/labcoat.py"""
import os
from PIL import Image
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'parts')
BLUE = (147, 196, 232)
for body, cut in (('f', 'coat'), ('m', 'tie'), ('s', 'tie')):
    im = Image.open(os.path.join(P, f'cloth_{body}_{cut}.png')).convert('RGBA'); px = im.load()
    for y in range(80, 128):
        for x in range(36, 92):
            r, g, b, a = px[x, y]
            hi, lo = max(r, g, b), min(r, g, b)
            if a and hi > 90 and hi - lo < .22 * hi:  # the shirt: pale and grey, unlike the skin, the cloth and the tie
                k = min(1, (.3*r + .59*g + .11*b) / 240)
                px[x, y] = tuple(int(c * k) for c in BLUE) + (a,)
    im.save(os.path.join(P, f'cloth_{body}_lab.png'))
