"""Fixed hardware seen through the cabin windows, in station coordinates."""
import json
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.stats import qmc
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh


def octahedron(side):
    u = np.linspace(-1., 1., side)
    x, z = np.meshgrid(u, u)
    y = np.abs(x) + np.abs(z) - 1.
    fold = np.maximum(0., y)
    rays = np.stack([x - np.sign(x)*fold, y, z - np.sign(z)*fold], -1).reshape(-1, 3)
    return np.float32(rays / np.linalg.norm(rays, axis=1, keepdims=True))


def through(port, points, directions, inward=False):
    """Uniform positions on the front pane. Keep rays clearing the rear rim."""
    width, height = port['bottom'], port['height']
    x = (points[..., 0] - .5)*width
    y = (points[..., 1] - .5)*height

    def inside(u, v):
        if port['round']:
            return u*u + v*v <= (.5*width)**2
        span = width + (port['top']-width)*(.5+v/height)
        return (np.abs(u) <= .5*span) & (np.abs(v) <= .5*height)

    axes = np.array(port['axes'])
    ray = directions @ axes.T
    t = port['depth']/ray[..., 2]
    clear = inside(x, y) & inside(x-t*ray[..., 0], y-t*ray[..., 1])
    surface = port['center'] + x[..., None]*axes[0] + y[..., None]*axes[1]
    if inward:
        # Trace the same clear chords from the glass back into the well.
        # An internal shade is behind the exterior clipping plane.
        origin = np.broadcast_to(surface, clear.shape+(3,))
        directions = -directions
    else:
        origin = surface + directions*(.003+port['cut']/ray[..., 2, None])
    return clear, np.float32(origin[clear]), np.float32(np.broadcast_to(directions, origin.shape)[clear])


def sky_rays(port, inward=False):
    # Keep the ordering of the live sky samples. The interior light maps
    # already include losses inside the barrel, so only count the hull.
    rays = np.array(port['rays']).reshape(-1, 4)[:, :3]
    points = qmc.Sobol(2, seed=142).random_base2(10)
    return through(port, points[None, :, :], rays[:, None, :], inward)


def sky_visibility(scene, clear, eye, direction):
    visible = np.zeros_like(clear)
    visible[clear] = scene.run(eye, direction, query='DISTANCE') > 150.
    return visible.sum(axis=1)/np.maximum(1, clear.sum(axis=1))


def lid_visibility(base, covers, panes):
    """Angular sightline masks, in the same order as windowTransfers."""
    with open(base+'.lids', 'rb') as file:
        for lid in covers['lids']:
            ports = lid['ports']
            vertices, faces, offset = [], [], 0
            for _ in range(lid['count']):
                n, m = np.fromfile(file, np.int32, 2)
                vertices.append(np.fromfile(file, np.float32, 3*n).reshape(-1, 3))
                faces.append(np.fromfile(file, np.int32, m).reshape(-1, 3)+offset)
                offset += n
            pin = np.float32(lid['pin'])
            local = np.concatenate(vertices)-pin
            triangles = np.concatenate(faces)
            rays = [sky_rays(panes[i], lid.get('inward', False)) for i in ports]
            masks = [[] for _ in ports]
            for angle in np.linspace(0., lid['arc'], covers['steps']+1):
                tilt = Rotation.from_rotvec(np.array(lid['axis'])*angle)
                scene = rtcore_scene.EmbreeScene()
                geo = TriangleMesh(scene, np.float32(tilt.apply(local))+pin, triangles)
                for data, samples in zip(masks, rays):
                    data.append(sky_visibility(scene, *samples))
            # The frame seals the small gap around the closed cover.
            masks[0][0].fill(0.)
            for data in masks:
                yield np.concatenate(data)


def returned(port, scene, colors, station, sources):
    # Integrate over position and projected solid angle. At a hit, trace
    # back toward each possible source and remember its RGB throughput.
    samples = qmc.Sobol(4, seed=713).random_base2(16)
    u, angle = samples[:, 2], samples[:, 3]*(2*np.pi)
    rays = np.stack([np.sqrt(u)*np.cos(angle), np.sqrt(u)*np.sin(angle), np.sqrt(1-u)], -1)
    _, eye, ray = through(port, samples[:, :2], rays @ port['axes'])
    hit = scene.run(eye, ray, query='INTERSECT', output=1)
    keep = np.flatnonzero(hit['tfar'] < 150.)
    result = np.zeros((len(sources), 3), np.float32)
    if not len(keep):
        return result
    normal = hit['Ng'][keep]
    normal /= np.maximum(1.e-10, np.linalg.norm(normal, axis=1, keepdims=True))
    back = np.sum(normal*ray[keep], axis=1) > 0.
    normal[back] *= -1.
    origin = eye[keep] + hit['tfar'][keep, None]*ray[keep] + .006*normal
    rgb = np.float32(colors[hit['primID'][keep], back.astype(int)])/(255.*len(eye))
    beam = np.empty_like(origin)
    for i, source in enumerate(sources):
        cosine = np.sum(normal*source, axis=1)
        front = np.flatnonzero(cosine > 0.)
        if not len(front):
            continue
        beam[:len(front)] = source
        clear = station.run(origin[front], beam[:len(front)], query='DISTANCE') > 150.
        lit = front[clear]
        result[i] = np.sum(cosine[lit, None]*rgb[lit], axis=0)
    return result


def window_light(base, vertices, faces, station, colors):
    with open(base + '.ports') as file:
        layout = json.load(file)
    panes, shells = layout['panes'], layout['shells']
    sizes = [len(f) for f in faces]
    if sum(sizes) != len(colors) or len(shells) != len(faces):
        raise ValueError('Missing station surfaces')
    sources = octahedron(layout['side'])
    output = []
    # The full pressure shell remains in the shadow test toward the
    # source. Match the renderer's cutaway only on the outward path.
    # Bores on the same module are adjacent. Only retain one cutaway.
    active = None
    for port in panes:
        room = port['id']
        if active != room:
            active = room
            view, paint, geo = station, colors, None
            if room in shells:
                visible = np.not_equal(np.array(shells, dtype=object), room)
                view = rtcore_scene.EmbreeScene()
                geo = TriangleMesh(view, np.concatenate(vertices), np.concatenate([f for f, ok in zip(faces, visible) if ok]))
                paint = colors[np.repeat(visible, sizes)]
        sky = sky_visibility(view, *sky_rays(port))
        light = returned(port, view, paint, station, sources)
        output.extend([sky, np.sqrt(light).ravel()])
        print('Window', room, 'sky visibility', round(np.dot(sky, port['rays'][3::4]), 3), flush=True)
    output.extend(lid_visibility(base, layout['covers'], panes))
    np.rint(255*np.concatenate(output)).clip(0, 255).astype(np.uint8).tofile(base+'.windows')
