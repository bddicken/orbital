"""Pack annual VIIRS light measurements for the existing land atlas.

Use the 2024 GeoTIFF from T. Hengl (OpenGeoHub), CC BY 4.0, based on
Earth Observation Group VNL V2. Source, citation and modifications are
listed in SOURCES.md. Requires numpy, tifffile and imagecodecs.
Run with the path of the downloaded GeoTIFF as the only argument.
"""
import json
import sys
import zlib
from pathlib import Path
import numpy as np
import tifffile

root = Path("public/earth")
dest = root / "lights"
dest.mkdir(exist_ok=True)
terrain = set(json.loads((root / "pages.json").read_text()))
files = {}
width = 1350
# Square-root compression of radiance with a soft shoulder. Preserve
# small towns without clipping the cores of the brightest cities.
level = np.arange(32768, dtype=np.float32)
encode = np.rint(255*np.sqrt(level/(level + 96))).astype('u1')

# Average emitted power before applying the inverse display curve. This
# keeps a small cluster of lights at its measured position without
# turning it into a bright 5 km disc in distant or partially loaded views.
signal = np.arange(256, dtype=np.float32)/255
t = np.clip((signal-.068)/.13, 0, 1)
lights = signal*t*t*(3-2*t)
power = .726*lights**2 + .018*lights
lookup = power[encode]
field = np.zeros((3600, 7200), dtype=np.float32)

def accumulate(a, x, y):
    # Two 6-post groups per output cell. Each 1350-post source tile has
    # an odd number of groups, so adjacent tiles share the edge cells.
    q = lookup[np.maximum(a, 0)].reshape(225, 6, 225, 6).mean((1, 3))
    for j in (0, 1):
        for i in (0, 1):
            row, col = (225*y+j)//2, (225*x+i)//2
            samples = q[j::2, i::2]
            field[row:row+len(samples), col:col+samples.shape[1]] += .25*samples

with tifffile.TiffFile(sys.argv[1]) as source:
    page = source.pages[0]
    lon, lat = page.tags['ModelTiepointTag'].value[3:5]
    scale = page.tags['ModelPixelScaleTag'].value[0]
    if lon != -180. or abs(scale*240 - 1.) > 1.e-6 or page.shape[1] != 64*width:
        raise ValueError("Expected the 15 arcsecond geographic grid")
    top = round((90-lat)/scale)
    h, w = page.tilelength, page.tilewidth
    columns = (page.shape[1]+w-1)//w
    # Decode only the required source blocks, never a full 6 GB array.
    for y in range(2, 28):
        origin = y*width-top
        if origin < 0 or origin+width > page.shape[0]:
            continue
        first = origin//h
        rows = (origin+width+h-1)//h - first
        strip = np.empty((rows*h, columns*w), dtype=np.int16)
        for j in range(rows):
            for i in range(columns):
                k = (j+first)*columns+i
                source.filehandle.seek(page.dataoffsets[k])
                data = source.filehandle.read(page.databytecounts[k])
                strip[j*h:(j+1)*h, i*w:(i+1)*w] = page.decode(data, k)[0].squeeze()
        for x in range(64):
            name = f'{x}-{y}'
            a = strip[origin%h:origin%h+width, x*width:(x+1)*width]
            if not np.any(a > 0):
                continue
            accumulate(a, x, y)
            if name not in terrain or np.count_nonzero(a >= 3) < 96:
                continue
            # Four adjacent samples occupy one RGBA texel in the 675x675
            # night quadrant of an existing atlas slot. No additional GPU
            # texture or sampler is needed.
            pixels = encode[np.maximum(a, 0)].reshape(675, 2, 675, 2)
            block = zlib.compress(pixels.transpose(0, 2, 1, 3).tobytes(), 7)
            path = dest / (name+'.bin')
            if not path.exists() or path.read_bytes() != block:
                path.write_bytes(block)
            files[name] = len(block)
        print(f"row {y}, {len(files)} pages, {sum(files.values())//1024} KiB", flush=True)
(root / 'lights.json').write_text(json.dumps(sorted(files), separators=(',', ':')))

for size, folder in [(7200, root), (3600, root/'small')]:
    folder.mkdir(exist_ok=True)
    if size == 3600:
        field = field.reshape(1800, 2, 3600, 2).mean((1, 3))
    data = np.searchsorted(.5*(power[1:]+power[:-1]), field).astype('u1')
    (folder / 'light-field.bin').write_bytes(zlib.compress(data.tobytes(), 9))
