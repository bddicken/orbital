"""Replace rugged ETOPO pages with 15 arc second samples, keeping flat
regions at 30 arc seconds. Run after prepare-relief.py. The input block
list is determined from the terrain, independent of political boundaries.
"""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import runpy
import subprocess
import zlib

import numpy as np
import tifffile

coarse = runpy.run_path(str(Path(__file__).with_name('prepare-relief.py')))
ROOT = coarse['ROOT']
STORE = Path('.work/raw/15s')
BLOCK, SIDE = 3600, 1350
BASE = 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/'


def priority(path):
    values = np.frombuffer(zlib.decompress(path.read_bytes()), np.uint8)
    if len(values) == (SIDE + 2) ** 2:
        return 10
    data = values.reshape(677, 677).cumsum(1, dtype=np.uint8)
    height = (.2 + 2.8 * np.maximum(0, data.astype(np.float32) - 20) / 235) ** 2 - .04
    row = int(path.stem.split('-')[1])
    cosine = np.cos((.5 - (row + .5) / 32) * np.pi)
    slope = np.maximum(np.abs(height[1:, 1:] - height[1:, :-1]) / cosine,
                       np.abs(height[1:, 1:] - height[:-1, 1:]))[::2, ::2]
    steep = slope > .145
    cells = steep[:330, :330].reshape(22, 15, 22, 15).mean((1, 3))
    # Include small, steep islands even when water dominates the full tile.
    peaks = .42 * cells.max() + .23 * cells[cells > .14].mean() if np.any(cells > .14) else 0
    return .8 * steep.mean() + 3.9 * (slope > .27).mean() + 10 * (slope > .50).mean() + peaks


def name(row, col):
    lat, lon = 90 - row * 15, (col % 24) * 15 - 180
    return f'{"N" if lat >= 0 else "S"}{abs(lat):02}{"E" if lon >= 0 else "W"}{abs(lon):03}'


def spans(index):
    lo, hi = index * SIDE - 1, (index + 1) * SIDE + 1
    for block in range(lo // BLOCK, (hi - 1) // BLOCK + 1):
        start = block * BLOCK
        a, b = max(start, lo), min(start + BLOCK, hi)
        yield block, slice(a - lo, b - lo), slice(a - start, b - start)


def pieces(key):
    x, y = map(int, key.split('-'))
    for row, ty, sy in spans(y):
        for col, tx, sx in spans(x):
            yield name(row, col), (ty, tx), (sy, sx)


def fetch(code):
    path = STORE / (code + '.tif')
    if path.is_file():
        return
    print('NOAA', code, flush=True)
    tmp = path.with_suffix('.part')
    url = BASE + 'ETOPO_2022_v1_15s_' + code + '_surface.tif'
    subprocess.run(['curl', '-fLsS', '--retry', '3', '--speed-time', '65',
                    '--speed-limit', '4096', '--max-time', '550', url, '-o', str(tmp)], check=True)
    with tifffile.TiffFile(tmp) as f:
        if f.pages[0].shape != (BLOCK, BLOCK):
            raise ValueError('Unexpected ETOPO shape in ' + code)
    tmp.replace(path)


@lru_cache(maxsize=9)
def field(code):
    data = tifffile.imread(STORE / (code + '.tif'))
    if data.shape != (BLOCK, BLOCK) or not np.isfinite(data).all():
        raise ValueError('Invalid height data for ' + code)
    return np.rint(data).astype(np.int16)


def refine(key, dest):
    height = np.empty((SIDE + 2, SIDE + 2), np.int16)
    for code, target, source in pieces(key):
        height[target] = field(code)[source]
    return coarse['store'](dest / (key + '.bin'), height)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fetch-only', action='store_true')
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--dest', type=Path, default=ROOT / 'relief')
    parser.add_argument('--threshold', type=float, default=.38)
    args = parser.parse_args()
    keys = json.loads((ROOT / 'pages.json').read_text())
    selected = [k for k in keys if priority(ROOT / 'relief' / (k + '.bin')) >= args.threshold]
    blocks = sorted({c for k in selected for c, _, _ in pieces(k)})
    print(f'{len(selected)} tiles from {len(blocks)} NOAA blocks', flush=True)
    STORE.mkdir(parents=True, exist_ok=True)
    if not args.offline:
        for code in blocks:
            fetch(code)
    if args.fetch_only:
        return
    args.dest.mkdir(parents=True, exist_ok=True)
    size, total = 0, 0
    for key in sorted(selected, key=lambda k: tuple(map(int, k.split('-')))):
        if args.offline and not all((STORE / (c + '.tif')).exists() for c, _, _ in pieces(key)):
            continue
        size += refine(key, args.dest)
        total += 1
    print(f'{total} high-resolution pages, {size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
