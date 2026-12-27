"""Linear masks for one six-cell row of an iROSA solar power module.
Run .work/venv/bin/python tools/xtj.py [--stage] with NumPy and Pillow.

All dimensions are in millimetres. The three channels store the area
of cell, metal on the front, and return strips on the back. Integrate
the fingers before reducing. Their width is well below one texel.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image


width, height = 4096, 384
across, pitch, stride = 738.8, 117.85, 70.9
samples = 4


def ribbon():
    # Trapezoids from the cell and SPM views on slide 10 of NASA
    # 20190032191. Scale the outline to 73.81 cm^2 of active area.
    stations = [0., .18, .824, 1.]
    chord = [.984, 1., .715, .465]
    area = np.dot(np.diff(stations), np.convolve(chord, [.5, .5], mode="valid"))
    length = np.sqrt(7381*.49/area)
    half = .5*length/.49
    field = np.zeros((height, width, 3), dtype="f")
    dx = across/(width*samples)
    # Parallel collector fingers interrupted by the three paired welds
    # and a common bus along the wide edge. Neighbouring cells carry
    # current in opposite directions along the module.
    for column in range(6):
        centre = across*.5+(column-2.5)*pitch
        lo, hi = int((centre-69)*width/across), int((centre+69)*width/across)+1
        x = np.abs(dx*(np.arange(lo*samples, hi*samples, dtype="f")+.5)-centre)
        y = stride*((np.arange(height*samples, dtype="f")+.5)/(height*samples)-.5)
        y = y[:, None]*(-1)**column+length*.5
        outline = half*np.interp(y/length, stations, chord).astype("f")
        cell = (y >= 0) & (y < length) & (x < outline)
        # Coverage of 14 µm lines with a pitch of about 450 µm.
        period = 2*half/296
        distance = np.abs(x % period-period*.5)
        fingers = np.clip(.5+(.007-distance)/dx, 0, 1)
        bus = (y < .72) & (x < 65)
        metal = np.where(bus, .76, fingers)*cell
        weld = np.minimum(x, np.abs(x-32.4))
        pad = (weld < 3.08) & (y < 1.09) & (y > -1.5)
        metal[pad] = .96
        # Each pair wraps past the edge and under the next slide.
        wrap = (weld > .36) & (weld < 1.62)
        metal[wrap & (y < -.46)] = .93
        metal[wrap & (y > length)] = .66
        back = np.zeros_like(metal)
        back[(weld < 1.62) & (y > length-10.4)] = .63
        back[(weld < 1.62) & (y < -.13)] = .68
        back[(weld < 2.4) & (y > length-10.4) & (y < length-6.5)] = .92
        for channel, coverage in enumerate((cell, metal, back)):
            field[:, lo:hi, channel] += coverage.reshape(height, samples, hi-lo, samples).mean(axis=(1, 3))
    return np.rint(255*field).astype('uint8')


if __name__ == '__main__':
    dest = Path('.work' if '--stage' in sys.argv else 'public/models')
    Image.fromarray(ribbon()).save(dest/'xtj.webp', lossless=True, method=6)
