"""Periodic slope field for loose aluminized and amber thermal blankets.
Run with .work/venv/bin/python tools/foil.py [--stage].
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates, zoom


size = 768
rng = np.random.default_rng(19650714)
v, u = np.mgrid[:size, :size].astype("f") + .5


def bend(rows):
    # Wrap around pixel centres. Both the warp and the gradient must
    # agree across the edge of the tile at every scale.
    field = rng.normal(size=(rows, rows)).astype("f")
    return zoom(field, size / rows, mode="grid-wrap", grid_mode=True)


def facets(x, y, angle, radius):
    # A buckled sheet develops long creases joining the nearby points
    # of high curvature. Choose their lengths and direction separately
    # for each layer. Points immediately across a seam are neighbours.
    knots = rng.uniform(0, size, (x * y, 2))
    heights = rng.normal(size=len(knots))
    c, s = np.cos(angle), np.sin(angle)
    warp = np.array([[x*c, -y*s], [x*s, y*c]]) / size
    points = np.concatenate([knots + size*np.array([i, j])
                             for i in (-1, 0, 1) for j in (-1, 0, 1)])
    lookup = LinearNDInterpolator(points @ warp, np.tile(heights, 9))
    w = np.stack([u, v], -1) @ warp
    z = lookup(w)
    # Slightly bowed, pinched planes. The tightest reversals of slope
    # are rounded over a finite radius instead of a step in the normal.
    z += .42 * np.abs(z - .15)
    z = gaussian_filter(z, radius, mode="wrap")
    return z / np.std(z)


def film():
    # Relief in texels. Long creases break up into finer folds around
    # pressure points. The mesh supplies larger folds and the seams.
    h = 8.2 * facets(7, 12, -.24, 2.4) + 3.5 * facets(23, 13, .97, 1.54)
    h += 1.12 * facets(19, 42, -.72, 1.15)
    dx, dy = (7.7*bend(6) + 1.7*bend(19) + .28*bend(66) for _ in range(2))
    h = map_coordinates(h, [v-.5+dy, u-.5+dx], mode="grid-wrap")
    h += .61 * facets(38, 68, .49, .84)
    h += .18 * bend(92) + .049 * bend(243)
    sx, sy = [gaussian_filter(h, .82, order=order, mode="wrap")
              for order in [(0, 1), (1, 0)]]
    # Keep all three components. Length lost to texture filtering is
    # a measure of the unresolved variation in the normal distribution.
    slopes = np.stack([sx, sy, np.ones_like(sx)], -1)
    slopes /= np.linalg.norm(slopes, axis=-1, keepdims=True)
    return np.round(127.5 + 127.5*slopes).astype("uint8")


if __name__ == "__main__":
    path = Path(".work" if "--stage" in sys.argv else "public/models")
    path.mkdir(exist_ok=True, parents=True)
    Image.fromarray(film()).save(path / "foil.webp", lossless=True, method=5)
