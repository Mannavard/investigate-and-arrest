"""The lab's still and minimap in warm neo-noir (scene.webp -> scene-warm.webp): a smooth grade, no palette
snapping, so things keep their own colour. Lamplight goes to honey, shadows to indigo or wine instead of black,
the blue of the snow calms down. The page mixes it with the original by a slider."""
from pathlib import Path
import numpy as np
from PIL import Image

M1 = np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]])
M2 = np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])

def to_lab(rgb):
    c = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return np.cbrt(c @ M1) @ M2

def to_rgb(lab):
    c = ((lab @ np.linalg.inv(M2)) ** 3 @ np.linalg.inv(M1)).clip(0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

here = Path(__file__).parent
for name in ('scene', 'mini'):
    a = np.asarray(Image.open(here / f'{name}.webp').convert('RGB')) / 255
    rgb = a.reshape(-1, 3)
    lab = to_lab(rgb)
    L, A, B = lab.T
    warm = step(rgb[:, 0] - rgb[:, 2], -0.10, 0.06)      # lamplight and wood against snow and sky
    blue = step(-B, 0.02, 0.10)
    light, dark = step(L, 0.42, 0.78), 1 - step(L, 0.12, 0.42)
    A2 = A * (1 - 0.30 * blue) + 0.016 * warm * light + dark * (0.010 + 0.012 * warm)
    B2 = B * (1 - 0.42 * blue) + 0.062 * warm * light + 0.022 * warm * (1 - light) - 0.016 * dark * (1 - warm)
    L2 = 0.055 + L * 0.955 + 0.02 * warm * light         # no true black
    out = to_rgb(np.stack([L2, A2, B2], 1)).clip(0, 1).reshape(a.shape)
    Image.fromarray((out * 255).round().astype('uint8')).save(here / f'{name}-warm.webp', quality=93)
