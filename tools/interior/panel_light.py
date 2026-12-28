"""Visibility of ceiling lights and active displays behind fixed hardware."""
import hashlib
import json
from pathlib import Path
import sys

from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import numpy as np
from PIL import Image

from radiance import read

side = 256
columns = 4


def unit(v):
    return v / np.linalg.norm(v)


def panels(path):
    # Match PanelField's two ranges and stable sort down the local +Z
    # axis. A moving task lamp is on a separate circuit.
    lamps = [p for p in json.loads(path.with_suffix('.json').read_text())
             if 'u' in p and 'v' in p and not p.get('independent') and p['rgb'][1] >= .24]
    count = json.loads(path.with_suffix('.grid').read_text())['displays']
    screens = json.loads(path.with_suffix('.displays').read_text()) if count else []
    if len(screens) != count:
        raise ValueError('Stale display layout for ' + path.stem)
    for group in (lamps, screens):
        for p in sorted(group, key=lambda v: v['at'][2]):
            if 'up' in p:
                u = unit(np.cross(p['up'], p['normal'])) * (.5 * p['width'])
                v = unit(p['up']) * (.5 * p['height'])
            else:
                u, v = np.asarray(p['u']), np.asarray(p['v'])
            z = unit(np.cross(u, v))
            yield np.asarray(p['at']), np.asarray([unit(u), unit(v), z]), u, v


def hemisphere():
    # Invert (x, y) / (1 + a*z) on the unit hemisphere. A viewpoint
    # behind the emitting plane concentrates samples in the bright
    # middle of the beam. Extend the rim through the unused corners.
    a = .35
    coord = (np.arange(side) + .5) * (2 / side) - 1
    uv = np.stack(np.meshgrid(coord, coord), axis=-1).reshape(-1, 2)
    uv /= np.maximum(1, np.linalg.norm(uv, axis=1, keepdims=True))
    r2 = np.minimum(1., (uv * uv).sum(axis=1, keepdims=True))
    z = (1. - r2) / (np.sqrt(1. - (1. - a*a)*r2) + a*r2)
    return np.concatenate((uv * (1. + a*z), z), axis=1)


def obstruction(scene, origin, direction, u, v):
    # Estimate the receiver distance. A wire over the middle of a long
    # lamp should not bring the whole image into focus on the wire.
    layers = []
    for x, y in [(0, 0), (.18, .083), (-.18, -.083), (.083, -.18), (-.083, .18)]:
        start = np.full_like(direction, origin + x*u + y*v)
        layers.append(scene.run(start, direction, query='DISTANCE'))
    focus = np.clip(np.median(layers, axis=0), .37, 4.)[:, None]

    # Aim thirteen stratified points across the diffuser at that same
    # receiver. Retain the central ray. Leaving the others unnormalised
    # expresses every hit in the centre ray's distance coordinates.
    hits = [layers[0]]
    for i in range(-6, 7):
        if i == 0:
            continue
        j = (5*i + 6) % 13 - 6
        offset = np.float32((i*u + j*v) * (1.7 / 13))
        start = np.full_like(direction, origin + offset)
        hits.append(scene.run(start, direction - offset/focus, query='DISTANCE'))
    return partition(hits)


def partition(hits):
    # A narrow rail can hide only part of a diffuser. Keep the original
    # median depth and split off a second population when the depths
    # separate. Favour gaps supported by several rays over a lone outlier.
    depths = np.sort(np.clip(hits, 0., 5.), axis=0)
    cuts = np.arange(1, 13)
    support = np.minimum(cuts, 13 - cuts)
    gaps = np.diff(depths, axis=0)
    split = 1 + np.argmax(gaps * support[:, None]**.65, axis=0)
    count = np.minimum(split, 13 - split)
    minority = np.where(split > 6, (13 + split)//2, (split - 1)//2)
    other = depths[minority, np.arange(depths.shape[1])]
    median = depths[6]
    # Nearby depths often describe the same sloping surface. Ignore
    # these small differences. Round the second depth outwards so its
    # coarser quantization doesn't shadow the surface that produced it.
    far = np.ceil(31 * np.sqrt(.2 * other))
    packed = np.where(np.abs(median - other) > .064, 32 * count + far, 0)
    return median, packed.astype(np.uint8)


def bake(path, force=False):
    output = path.with_suffix('.lamps.webp')
    stamp = path.with_suffix('.lamps-stamp')
    sources = list(panels(path))
    if not sources:
        output.unlink(missing_ok=True)
        stamp.unlink(missing_ok=True)
        return
    p, _, _, albedo, solid = read(path, True)
    # The solver assigns zero reflectance to self-lit faces. The source
    # plane can be inside an emitting tube, as in Prichal. Only the
    # housing and the wire guard in front of that tube can cast shadows.
    fixed = np.any(albedo, axis=1)
    # A cover baked in its closed position would still block reflections
    # after it opened. The two diffuse solutions handle those pieces.
    for part in json.loads(path.with_suffix('.parts').read_text()):
        first = part['first']
        fixed[first:first + part['n']] = False
    faces = solid[fixed[solid[:, 0]]]
    # Only the positions, the final set of opaque triangles and the
    # sorted emitters enter the depth calculation. A change to the ink,
    # lamp colour or diffuse light field can leave all three intact.
    key = hashlib.blake2b(Path(__file__).read_bytes(), digest_size=20)
    key.update(np.int64([len(p), len(faces), len(sources)]))
    key.update(p)
    key.update(faces)
    for center, basis, u, v in sources:
        key.update(np.float64([center, *basis, u, v]))

    def signature():
        # Also invalidate a truncated or replaced image in the work area.
        digest = key.copy()
        digest.update(output.read_bytes())
        return digest.hexdigest()

    if not force and output.is_file() and stamp.is_file() and stamp.read_text() == signature():
        return
    scene = rtcore_scene.EmbreeScene()
    mesh = TriangleMesh(scene, p, faces)
    rows = (len(sources) + columns - 1) // columns
    image = np.zeros((rows, side, columns, side, 3), np.uint8)
    image[..., 0] = 255
    rays = hemisphere()
    for i, (center, basis, u, v) in enumerate(sources):
        origin = center + .00052 * basis[2]
        direction = np.asarray(rays @ basis, dtype=np.float32)
        depth, coverage = obstruction(scene, origin, direction, u, v)
        # Keep extra precision near the mounting hardware. All lights
        # have faded out before the 5 m limit of the map.
        value = np.sqrt(np.clip(depth * .2, 0, 1)) * 255
        tile = image[i // columns, :, i % columns]
        tile[..., 0] = np.rint(value.reshape(side, side))
        tile[..., 1] = coverage.reshape(side, side)
    Image.fromarray(image.reshape(rows * side, columns * side, 3)).save(output, lossless=True, method=5)
    stamp.write_text(signature())


if __name__ == '__main__':
    for room in sys.argv[1:]:
        if not room.startswith('--'):
            bake(Path('.work/interior') / (room + '.bin'), '--rebake' in sys.argv)
