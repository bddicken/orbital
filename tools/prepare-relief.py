"""Build compact elevation fields from NOAA's ETOPO 2022 surface GeoTIFF.

Run after prepare-tiles.mjs. Source samples are cell centers at 30 arc seconds.
GPU pages have a one-sample gutter on all sides for continuous interpolation.
"""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import sys
import zlib

import numpy as np
import tifffile


COLS, ROWS, WIDTH = 43200, 21600, 675
RAW = Path('.work/raw/etopo30.tif')
ROOT = Path('public/earth')


def read_metres(path):
    with tifffile.TiffFile(path) as source:
        data = source.pages[0]
        if data.shape != (ROWS, COLS) or max(o + n for o, n in zip(
                data.dataoffsets, data.databytecounts)) > path.stat().st_size:
            raise ValueError('Expected the complete 30 arc second global surface GeoTIFF')
        # Kilometre-scale posts do not need sub-metre precision. Retain
        # signed values for shelf color, coastlines and terrain depressions.
        heights = np.empty(data.shape, dtype=np.int16)
        for pixels, (_, _, y, x, _), shape in data.segments(maxworkers=4):
            h, w = min(ROWS - y, shape[1]), min(COLS - x, shape[2])
            heights[y:y + h, x:x + w] = np.rint(pixels[0, :h, :w, 0])
        return heights


def encode(metres):
    # Reserve 0..19 for the first 500 metres of continental shelf. The
    # square-root curve above sea level resolves a few metres in lowlands.
    elevation = np.maximum(metres, 0) * np.float32(.001)
    positive = 20 + (np.sqrt(elevation + .04) - .2) * (235 / 2.8)
    shelf = 20 - np.sqrt(np.maximum(-metres, 0) * np.float32(.8))
    return np.rint(np.clip(np.where(metres < 0, shelf, positive), 0, 255)).astype('uint8')


def store(path, data):
    # Horizontal deltas, modulo 256, then a zlib stream. The decoder only
    # needs a prefix sum. byte 0 of each line starts a fresh predictor.
    values = encode(data)
    values[:, 1:] -= values[:, :-1]
    stream = zlib.compress(values.tobytes(), 6)
    path.write_bytes(stream)
    return len(stream)


def coarse(heights, stride):
    rows, cols = ROWS // stride, COLS // stride
    result = np.empty((rows, cols), np.float32)
    for i in range(0, rows, 30):
        band = heights[i * stride:(i + 30) * stride].reshape(-1, stride, cols, stride)
        # Keep high coastlines and small islands from disappearing into a
        # very deep trench when filtering across the shoreline.
        land = np.maximum(band, 0).mean(axis=(1, 3), dtype=np.float32)
        water = np.maximum(band, -500).mean(axis=(1, 3), dtype=np.float32)
        result[i:i + 30] = np.where(land > 0, land, water)
    return result


def build(heights, root, keys):
    (root / 'relief').mkdir(parents=True, exist_ok=True)
    (root / 'small').mkdir(exist_ok=True)
    for sub, stride in [('', 6), ('small', 12)]:
        n = store(root / sub / 'relief.bin', coarse(heights, stride))
        print(f'Base {COLS // stride} × {ROWS // stride} {n / 1e6:.2f} MB', flush=True)

    def generate(key):
        x, y = (int(n) * WIDTH for n in key.split('-'))
        band = heights[y - 1:y + WIDTH + 1, :]
        if x == 0 or x + WIDTH == COLS:
            tile = np.take(band, np.arange(x - 1, x + WIDTH + 1) % COLS, axis=1)
        else:
            tile = band[:, x - 1:x + WIDTH + 1]
        if tile.shape != (WIDTH + 2, WIDTH + 2):
            raise ValueError('Invalid elevation tile ' + key)
        return store(root / 'relief' / (key + '.bin'), tile)

    with ThreadPoolExecutor(max_workers=5) as pool:
        size = sum(pool.map(generate, keys))
        print(f'{len(keys)} pages, {size / 1e6:.2f} MB')


if __name__ == '__main__':
    file = Path(sys.argv[1]) if len(sys.argv) > 1 else RAW
    build(read_metres(file), ROOT, json.loads((ROOT / 'pages.json').read_text()))
