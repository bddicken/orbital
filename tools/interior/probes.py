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


def panorama(scene, faces, vertex, origin, width, background):
    # The cube map generator uses a bottom-to-top latitude convention.
    # Supersample in linear light to keep narrow LEDs and specular strips.
    height, scale = width//2, 2
    px = 2*np.pi*((np.arange(scale*width)+.5)/(width*scale)-.5)
    py = np.pi*((np.arange(scale*height)+.5)/(height*scale)-.5)
    # Limit peak memory when tracing a higher resolution reflection.
    result = np.empty((height, width, 3), np.float32)
    for row in range(0, height, 64):
        lon, lat = np.meshgrid(px, py[row*scale:(row+64)*scale])
        c = np.cos(lat)
        rays = np.stack((np.cos(lon)*c, np.sin(lat), np.sin(lon)*c), -1).reshape((-1,3)).astype(np.float32)
        trace = scene.run(np.full_like(rays, origin), rays, query='INTERSECT', output=1)
        index = trace['primID']
        inside = index >= 0
        a, b, d = faces[index[inside]].T
        u = trace['u'][inside, None]
        v = trace['v'][inside, None]
        light = np.full_like(rays, background)
        light[inside] = vertex[a]*(1-u-v)+vertex[b]*u+vertex[d]*v
        result[row:row+64] = light.reshape(-1, scale, width, scale, 3).mean(axis=(1, 3))
    return result


def radiance(scene, faces, path, lit, adjacent=()):
    parts = []
    first = 0
    for source in (path, *adjacent):
        batch = reflectors(source, lit[first:])
        parts.append(batch)
        first += len(batch)
    if first != len(lit):
        raise ValueError('Inconsistent number of radiance samples in ' + path.name)
    light = panorama(scene, faces, np.concatenate(parts), 0., 512, 0. if adjacent else .08)
    # Log-linear RGB with a fixed scale. The shader uses linear values
    # decoded once at load, before roughness prefiltering.
    packed = np.rint(np.log2(1+np.clip(light, 0, 31))*51).astype(np.uint8)
    Image.fromarray(packed).save(path.with_suffix('.light.webp'), quality=96, method=4)


if __name__ == '__main__':
    # The floating water drop is a miniature lens. Trace from its home
    # position, including the labels omitted from the shadow geometry.
    from pathlib import Path
    import sys
    from embreex import rtcore_scene
    from embreex.mesh_construction import TriangleMesh
    from radiance import read

    path, output = map(Path, sys.argv[1:3])
    centre = np.asarray(sys.argv[3:6], np.float32)
    positions, _, faces, _ = read(path)
    scene = rtcore_scene.EmbreeScene()
    mesh = TriangleMesh(scene, positions, faces)
    levels = np.fromfile(path.with_suffix('.ao'), np.uint8).reshape((-1, 3))
    vertex = reflectors(path, (levels.astype(np.float32)/127.5)**2)
    light = panorama(scene, faces, vertex, centre, 1536, .002)
    # More precision in the dark reflections. The inverse in WaterBall
    # needs only two multiplies per sample and no CPU conversion.
    packed = np.rint(np.cbrt(np.clip(light, 0, 15.625))*102).astype(np.uint8)
    Image.fromarray(packed).save(output, quality=96, method=4)

