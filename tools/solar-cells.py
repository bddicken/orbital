"""Masks for a pair of 80 mm silicon cells. Run with
.work/venv/bin/python tools/solar-cells.py [--stage].

The two faces share the four through contacts. The rear foil bridges
alternate rows, so the repeat is twice as long in the direction of
deployment. All channels store linear area fractions for mip filtering.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image


side = 512
samples = 4
size = side*samples
v, u = (np.mgrid[:size, :size].astype("f")+.5)/size


def front():
    # Figure 3-1 of NASA CR-189215 shows the divided current collectors.
    # More fingers start part way out to keep the spacing at the rim.
    x, y = np.abs(u-.5)-.25, np.abs(v-.5)-.25
    r = np.hypot(x, y)
    angle = np.arctan2(y, x)
    fingers = np.where(r < .083, 24, np.where(r < .164, 48, 96))
    period = np.float32(2*np.pi)/fingers
    distance = r*np.abs((angle+.5*period) % period-.5*period)
    # One line is narrower than a texel. Integrate its coverage before
    # reducing the cell, including at the two changes of pitch.
    return np.clip(.5+size*(.00016-distance), 0, 1)*(r > .035)


def rear():
    # View through the insulation in STS097-376-006 and ISS014-E-10053.
    # Draw both branches by mirroring about the centre of each cell.
    x = np.abs(u-.5)
    y = v
    corner = np.abs(y-.5)+x
    edge = (corner > .881) | (x > .482) | (y < .019) | (y > .981)
    window = (.106 + .017*np.cos(v*np.pi*2)).astype("f")
    window[edge] = .91
    metal = np.zeros_like(window)

    def land(a, b, c, d, opening, contact=0):
        mask = (x >= a) & (x < b) & (y >= c) & (y < d)
        window[mask] = opening
        metal[mask] = contact

    # The inner pair of pads is joined by a spine, with short arms
    # toward each weld. The return broadens into the next row.
    land(.133, .167, .02, .31, .81)
    land(.111, .227, .246, .314, .90, .24)
    land(.127, .184, .071, .126, .86)
    land(.119, .427, .111, .149, .83)
    land(.119, .178, .15, .207, .85)
    land(.12, .47, .506, .542, .68)
    land(.122, .191, .215, .755, .69, .13)
    land(.105, .24, .216, .282, .87, .25)
    land(.181, .265, .211, .297, .55, .39)
    land(.129, .244, .692, .758, .90, .28)
    land(.158, .237, .747, .806, .76, .21)
    land(.211, .252, .78, 1, .86)
    land(.211, .465, .821, .864, .84)
    # Crimped tabs and a bright rectangular opening in the foil.
    land(.346, .434, .205, .407, .73, .39)
    land(.36, .421, .224, .39, .94, .82)
    for centre in (.25, .75):
        radius = np.hypot(x-.25, y-centre)
        window[radius < .036] = .51
        metal[radius < .036] = .55
        window[radius < .021] = .39
        metal[radius < .021] = .24
    return window, metal


def collectors():
    transmission, tabs = rear()
    masks = np.stack([transmission, tabs, front()], axis=-1)
    pair = masks.reshape(side, samples, side, samples, 3).mean(axis=(1, 3))
    pair = np.concatenate((pair, pair[::-1]))
    return np.rint(255*pair).astype("uint8")


if __name__ == "__main__":
    dest = Path(".work" if "--stage" in sys.argv else "public/models")
    Image.fromarray(collectors()).save(dest/"collectors.webp", lossless=True, method=6)
