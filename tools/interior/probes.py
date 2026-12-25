"""Trace the unoccupied interior into a local HDR radiance probe.

This is lighting data for curved metal, instruments and glass. It is
derived entirely from the generated meshes, including the small fittings.
"""
import numpy as np
from PIL import Image


def reflectors(path, lit):
    parts = []
    first = 0
    with path.with_suffix('.rgb').open('rb') as source:
        while True:
            head = np.fromfile(source, np.int32, 2)
            if not len(head):
                break
            n, material = head
            colors = np.fromfile(source, np.float32, n).reshape((-1, 3))
            if material == 1:
                # Nearest diffusers also have an analytical specular term.
                # Keep a softer glow for distant, unsampled fixtures.
                colors *= np.where(colors.min(axis=1) > .25, 8.25, 2.71)[:, None]
            else:
                colors *= lit[first:first+len(colors)] * (1.3 if material == 2 else 2.07)
            parts.append(colors)
            first += len(colors)
    return np.concatenate(parts)


def radiance(scene, faces, path, lit, adjacent=()):
    parts = []
    first = 0
    for source in (path, *adjacent):
        batch = reflectors(source, lit[first:])
        parts.append(batch)
        first += len(batch)
    if first != len(lit):
        raise ValueError('Inconsistent number of radiance samples in ' + path.name)
    vertex = np.concatenate(parts)
    # The cube map generator uses a bottom-to-top latitude convention.
    # Supersample in linear light to keep narrow LEDs and specular strips.
    width, height, scale = 512, 256, 2
    px = 2*np.pi*((np.arange(scale*width)+.5)/(width*scale)-.5)
    py = np.pi*((np.arange(scale*height)+.5)/(height*scale)-.5)
    lon, lat = np.meshgrid(px, py)
    c = np.cos(lat)
    rays = np.stack((np.cos(lon)*c, np.sin(lat), np.sin(lon)*c), -1).reshape((-1,3)).astype(np.float32)
    origins = np.zeros_like(rays)
    trace = scene.run(origins, rays, query='INTERSECT', output=1)
    index = trace['primID']
    inside = index >= 0
    a, b, d = faces[index[inside]].T
    u = trace['u'][inside, None]
    v = trace['v'][inside, None]
    light = np.full_like(origins, 0. if adjacent else .08)
    light[inside] = vertex[a]*(1-u-v)+vertex[b]*u+vertex[d]*v
    light = light.reshape(height, scale, width, scale, 3).mean(axis=(1, 3))
    # Log-linear RGB with a fixed scale. The shader uses linear values
    # decoded once at load, before roughness prefiltering.
    packed = np.rint(np.log2(1+np.clip(light, 0, 31))*51).astype(np.uint8)
    Image.fromarray(packed).save(path.with_suffix('.light.webp'), quality=96, method=4)

