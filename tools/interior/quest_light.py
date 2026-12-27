"""Light reaching the outer half of the crew lock from its two panel lights."""
import json
from pathlib import Path
import sys

import numpy as np

from radiance import read, illuminate


def bake(path):
    spec = json.loads(path.with_suffix('.json').read_text())
    poses = spec['poses']
    p, n, _, albedo, casting = read(path.with_suffix('.bin'), True)
    bore, cover = poses[0][:2]
    start, end = bore['end'], cover['end']
    # Only the D-shaped throat and the lining on the inside of the
    # blanket are receivers. The outside face of the cloth must never
    # pick up stray samples from the bright cloth immediately behind it.
    x, y, z = (p[:end] - np.array(spec['origin'], np.float32)).T
    radius = np.maximum(np.hypot(x[:start], z[:start]), z[:start] + spec['cutDepth'])
    mask = np.zeros(end, np.float32)
    mask[:start] = np.clip((.551-radius)/.016, 0, 1) * (-y[:start] > .73)
    mask[start:] = np.clip((1.069+y[start:])/.011, 0, 1)
    out = np.empty((end, len(poses)), np.uint8)
    for i, pose in enumerate(poses):
        points, normals = p.copy(), n.copy()
        for part in pose:
            sel = slice(part['first'], part['end'])
            m = np.array(part['matrix'], np.float32).reshape(4, 4)
            points[sel] = p[sel] @ m[:3, :3] + m[3, :3]
            normals[sel] = n[sel] @ m[:3, :3]
        light, _ = illuminate(points, normals, casting, albedo, spec['lamps'], isolated=True)
        value = (light[:end] @ np.array([.213, .715, .072], np.float32)) * mask
        out[:, i] = np.rint(np.sqrt(np.clip(value, 0, 1))*255)
    out.tofile(path.with_suffix('.light'))


if __name__ == '__main__':
    bake(Path(sys.argv[1]))
