"""Periodic thermal blanket detail in material coordinates.

RG stores signed surface slopes and B stores cavity shading. Generate
with .work/venv/bin/python tools/insulation.py [--stage].
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

size = 1024
width = 1.32  # metres
rng = np.random.default_rng(20091112)
v, u = np.mgrid[0:size, 0:size].astype('f')


def field(rows, cols):
    values = rng.normal(size=(rows, cols)).astype('f')
    return zoom(values, (size/rows, size/cols), mode='grid-wrap', grid_mode=True)


def tuck(h, x, y, angle, length, w, amplitude):
    # Soft, off-centre pinch, high near its anchor and dying over its
    # span. Stamp a local patch across the tile boundary without a gap.
    c, s = np.cos(angle), np.sin(angle)
    bow = rng.uniform(-1.6, 1.6)*w
    lean = rng.uniform(-.63, .63)
    pad = 6*w
    xx = np.arange(np.floor(x+min(0, c*length)-pad), np.ceil(x+max(0, c*length)+pad), dtype=int)
    yy = np.arange(np.floor(y+min(0, s*length)-pad), np.ceil(y+max(0, s*length)+pad), dtype=int)
    dx, dy = xx[None, :]-x, yy[:, None]-y
    t = np.clip((c*dx+s*dy)/length, 0, 1)
    slack = np.sin(np.pi*t)
    cross = (-s*dx+c*dy+bow*slack)/(w*(.44+.56*slack+lean*(t-.5)))
    trough = (cross-rng.uniform(1.13, 2.47))*rng.uniform(.58, 1.05)
    profile = np.exp(-cross**2)-.53*np.exp(-trough**2)
    h[np.ix_(yy % size, xx % size)] += amplitude*profile*slack**1.6*(1.+lean*(.5-t))


def ripples():
    # A loose backing with clusters of folds radiating from common
    # attachment points. Distances below are in millimetres.
    h = 2.24*field(9, 6)+.8*field(24, 13)+.22*field(42, 54)
    mm = 1000*width/size
    for count, reach, pinch in [(44, 466, 14.7), (101, 234, 6.8), (192, 119, 3.6)]:
        for _ in range(count):
            x, y = rng.uniform(0, size, 2)
            angle = rng.uniform(-np.pi, np.pi)
            for i in range(rng.choice([1, 1, 2, 2, 2, 3, 4])):
                w = rng.uniform(.49, 1.39)*pinch/mm
                arc = rng.uniform(.43, 1.14)*reach/mm
                slope = rng.uniform(.074, .39)*rng.choice([-1, 1])
                dx, dy = rng.normal(size=2)*w*i
                tuck(h, x+dx, y+dy, angle+rng.normal()*.21, arc, w, slope*w*mm)
    dx, dy = (7*field(8, 11)+1.65*field(34, 42)+.26*field(106, 92) for _ in range(2))
    h = map_coordinates(h, [v+dy, u+dx], mode='grid-wrap')
    h += .092*field(127, 104)+.046*field(212, 203)
    slopes = [gaussian_filter(h, .85, order=axis, mode='wrap')/mm
              for axis in [(0, 1), (1, 0)]]
    # Crease occlusion at three scales. Use a finite footprint to keep
    # the yarn itself out of the cavity term. Lighting adds its own relief.
    shade = .55+.031*field(8, 5)+.021*field(33, 18)
    for radius, contrast in [(3, .19), (10, .088), (32, .031)]:
        level = gaussian_filter(h, radius, mode='wrap')
        shade += contrast*np.minimum(h-level, (h-level)*.33)
    return np.round(255*np.clip(np.stack([.5+.7*x for x in slopes]+[shade], -1), 0, 1)).astype('uint8')


if __name__ == '__main__':
    target = Path('.work' if '--stage' in sys.argv else 'public/models')
    target.mkdir(exist_ok=True, parents=True)
    Image.fromarray(ripples()).save(target/'insulation.webp', lossless=True, method=5)
