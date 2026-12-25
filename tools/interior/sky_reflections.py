"""Radiance returned from the cabin when a pressure window admits light.

Each layer is a response to one unit of daylight. It contains only the
geometry seen in reflection, already filtered by a GGX lobe. Rays through
clear glass contribute zero here. The renderer projects the bright
apertures independently, with parallax at the reflecting surface.
"""
from time import perf_counter

import numpy as np
from PIL import Image
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh


# A spread of about two texels at half height near the equator. The
# runtime uses the same perceptual roughness to mip mapping.
SIZES = (128, 64, 32, 16, 8, 4, 2, 1)
COUNTS = (16, 64, 192, 640, 1536, 3072, 4096, 4096)


def directions(width, samples):
    """Importance-sample the GGX distribution with V = R = N.

    Stratify by projected solid angle, discarding the lower hemisphere
    analytically. Rotate the sample sequence between adjacent texels.
    """
    height = max(1, width // 2)
    s, t = np.meshgrid((np.arange(width)+.5)/width, (np.arange(height)+.5)/height)
    a, b = (s.ravel()-.5) * (2*np.pi), (t.ravel()-.5)*np.pi
    axis = np.stack((np.cos(a)*np.cos(b), np.sin(b), np.sin(a)*np.cos(b)), -1)
    side = np.stack((-np.sin(a), np.zeros_like(a), np.cos(a)), -1)
    up = np.cross(side, axis)
    radius = min(1., .179*np.sqrt(128/width))
    alpha2 = radius**4
    v = (np.arange(samples)+.5)/(samples*(1+alpha2))
    cosine = 2*(1-v)/(1+(alpha2-1)*v)-1
    sine = np.sqrt(np.maximum(0, 1-cosine*cosine))
    phase = np.arange(samples)*2.399963229728653 + np.arange(len(axis))[:, None]*1.61803398875
    vectors = (axis[:, None]*cosine[None, :, None] +
               side[:, None]*(np.cos(phase)*sine)[..., None] +
               up[:, None]*(np.sin(phase)*sine)[..., None])
    return vectors.reshape((-1, 3)).astype(np.float32), (cosine/cosine.sum()).astype(np.float32)


def returned(scene, triangles, colors, coefficients, rays, weights):
    result = scene.run(np.zeros_like(rays), rays, query='INTERSECT', output=1)
    inside = result['primID'] >= 0
    a, b, c = triangles[result['primID'][inside]].T
    u = result['u'][inside, None]
    v = result['v'][inside, None]
    output = np.empty((coefficients.shape[1], len(rays)//len(weights), 3), np.float32)
    samples = np.zeros_like(rays)
    for i in range(len(output)):
        field = (coefficients[:, i:i+1].astype(np.float32)/255)**2
        lit = colors*field*2.23
        samples[inside] = lit[a]*(1-u-v)+lit[b]*u+lit[c]*v
        output[i] = np.einsum('nsd,s->nd', samples.reshape((-1, len(weights), 3)), weights)
    return output


def bake_probes(path, positions, triangles, colors, coeff):
    """Pack each 128 × 64 panorama and its roughness chain into 86 rows."""
    begin = perf_counter()
    output = path.with_suffix('.return.webp')
    scene = rtcore_scene.EmbreeScene()
    geometry = TriangleMesh(scene, positions, triangles)
    layers = []
    for size, count in zip(SIZES, COUNTS):
        rays, weights = directions(size, count)
        layers.append(returned(scene, triangles, colors, coeff, rays, weights))
    del scene, geometry
    data = np.concatenate(layers, axis=1)
    packed = np.zeros((len(data), 86*128, 3), dtype=np.uint8)
    packed[:, :data.shape[1]] = np.rint(255*np.sqrt(np.clip(data*.5, 0, 1)))
    if not np.isfinite(data).all():
        raise ValueError('Invalid reflected radiance in '+str(path))
    Image.fromarray(packed.reshape((-1, 128, 3))).save(output, lossless=True, method=4)
    print('  reflection', path.stem, len(data), 'layers, peak', round(float(data.max()), 4),
          'time', round(perf_counter()-begin, 2), flush=True)
