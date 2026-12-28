"""First diffuse bounce and obstruction of the Earth disc. Requires numpy,
scipy and embreex. Invoke through tools/build-station-light.ts."""
import json
import sys
import numpy as np
from scipy.ndimage import gaussian_filter
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

_, base, params, mode = sys.argv
layout = json.loads(params)
sun = np.float32(layout['sun'])
vertices, faces, offset = [], [], 0
with open(base + '.bin', 'rb') as file:
    while True:
        sizes = np.fromfile(file, np.int32, 2)
        if not len(sizes):
            break
        n, m = sizes
        vertices.append(np.fromfile(file, np.float32, 3*n).reshape((-1, 3)))
        faces.append(np.fromfile(file, np.int32, m).reshape((-1, 3)) + offset)
        offset += n

scene = rtcore_scene.EmbreeScene()
fixed_points, fixed_faces = np.concatenate(vertices), np.concatenate(faces)
geo = TriangleMesh(scene, fixed_points, fixed_faces)

# Fixed lights can share a single depth array. Rays have
# unit forward component, so the Embree distance is axial depth in m.
def work_lights(size, fixtures):
    grid = (np.arange(size, dtype=np.float32) + .5) * (3. / size) - 1.5
    x, y = np.meshgrid(grid, grid)
    screen = np.stack((x, y, np.ones_like(x)), axis=-1).reshape(-1, 3)
    depth = np.empty((len(fixtures), len(fixtures[0][2]), size*size), dtype='<u2')
    for i, (center, matrix, samples, _) in enumerate(fixtures):
        origin = np.empty_like(screen)
        basis = np.array(matrix, dtype=np.float32).reshape(3, 3)
        directions = np.ascontiguousarray(screen @ basis.T)
        for k, (sx, sy) in enumerate(samples):
            origin[:] = center + basis @ np.array([sx, sy, 0.])
            t = scene.run(origin, directions, query='DISTANCE')
            depth[i, k] = np.rint(np.minimum(16., t)*(65535./16.))
    rows = depth.reshape(-1, size)
    rows[1:] -= rows[:-1]
    rows.tofile(base + '.lights')

fixtures = layout['lights']
if mode != 'windows':
    work_lights(layout['workMapSize'], fixtures)
if mode == 'lights':
    sys.exit()

from window_transfer import window_light
colors = np.fromfile(base+'.rgb', np.uint8).reshape(-1, 2, 3)
window_light(base, vertices, faces, scene, colors)
if mode == 'windows':
    sys.exit()

# Keep directional detail in the probes. A separate RGB volume for
# every moment would triple the cost of sampling it on the exterior.
albedo = np.float32(colors) @ np.float32([.2126, .7152, .0722]) / 255.

def lattice(width, ny, nz, spacing, at):
    coords = np.indices((nz, ny, width), dtype=np.float32)
    points = np.ascontiguousarray(np.stack(coords[::-1], axis=-1).reshape((-1, 3)))
    points -= [(width-1)/2, (ny-1)/2, (nz-1)/2]
    points *= spacing
    points += at
    return points

def sphere(n):
    k = np.arange(n) + .5
    y = 1 - 2*k/n
    r = np.sqrt(1-y*y)
    return np.stack([r*np.cos(k*2.39996323), y, r*np.sin(k*2.39996323)], -1).astype(np.float32)

def surface(result, index, u):
    n = result['Ng'][index]
    n /= np.maximum(1.e-10, np.linalg.norm(n, axis=1, keepdims=True))
    back = np.sum(n*u, axis=1) > 0.
    n[back] *= -1
    return n, albedo[result['primID'][index], back.astype(int)]

# Do not smear the black interior of a sealed module into free space.
def smooth(volumes, obstruction, sigma):
    valid = np.clip((.94-obstruction)*6., 0., 1.)
    norm = np.maximum(.001, gaussian_filter(valid, sigma))
    for volume in volumes:
        for j in range(4):
            volume[..., j] = gaussian_filter(volume[..., j]*valid, sigma)/norm

def ramp(a, b, x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)

# Integrate one diffuse return from the two reflectors. The beam
# profile and range follow work-light.glsl. Use one aperture sample
# per direction, and check the entire segment back to the emitter.
def floodlight(origin, matrix, samples, box, sizes):
    # Trace the desktop and compact probe centres together. The two
    # fits share the same independent measurements on real surfaces.
    count = 1536
    receivers_at, facing = receivers(scene, fixed_points, fixed_faces, sphere(32), box)
    reach = (receivers_at+.13*facing-box[:3])/box[3]
    grids = []
    for nx, ny, nz in sizes:
        spacing = np.float32(box[3])/np.float32([nx//2, ny, nz])
        grids.append(lattice(nx//2, ny, nz, spacing, box[:3]))
    probes = np.concatenate(grids)
    points = np.concatenate((probes, receivers_at+.006*facing))
    basis = np.float32(matrix).reshape(3, 3)
    sources = np.float32(origin) + np.float32(samples) @ basis[:, :2].T
    field = np.zeros((len(probes), 4), np.float32)
    target = np.zeros(len(facing), np.float32)
    hits = np.zeros(len(probes), np.float32)
    beam = np.empty_like(points)
    for k, u in enumerate(sphere(count)):
        beam[:] = u
        result = scene.run(points, beam, query='INTERSECT', output=1)
        t = result['tfar']
        hits += t[:len(probes)] < 9.
        index = np.where((t > .003) & (t < 15.))[0]
        n, reflectance = surface(result, index, u)
        p = points[index] + t[index, None]*u + .006*n
        ray = sources[k % len(sources)] - p
        d2 = (ray*ray).sum(axis=1)
        d = np.sqrt(d2)
        ray /= np.maximum(1.e-7, d[:, None])
        cosine = (n*ray).sum(axis=1)
        aim = -(ray*basis[:, 2]).sum(axis=1)
        lit = np.where((aim > .571) & (d2 < 169) & (d2 > .0036) & (cosine > 0.))[0]
        if not len(lit):
            continue
        clear = scene.run(p[lit], ray[lit], query='DISTANCE') > d[lit]-.004
        j = lit[clear]
        weight = ramp(.571, .961, aim[j])*ramp(169, 81, d2[j])*cosine[j]/(d2[j]+.46)
        energy = weight*reflectance[j]/count
        at = index[j]
        free = at < len(probes)
        field[at[free]] += energy[free, None]*np.append(2*u, 1.)
        surface_ids = at[~free]-len(probes)
        target[surface_ids] += 4.*energy[~free]*np.maximum(0., np.sum(facing[surface_ids]*u, axis=1))
    volumes = []
    first = 0
    for grid, (nx, ny, nz) in zip(grids, sizes):
        width = nx//2
        section = slice(first, first+len(grid))
        first += len(grid)
        volume = field[section].reshape(nz, ny, width, 4)
        smooth([volume], hits[section].reshape(nz, ny, width)/count, .392)
        # Keep each fit inside its half of the texture. The mobile grid
        # needs a slightly wider margin around the packing boundary.
        keep = np.max(np.abs(reach), axis=1)<.5-1./nx
        coords = (reach[keep]+.5)*[width, ny, nz]-.5
        fit_flood(volume, coords, facing[keep], target[keep])
        volume[volume[..., 3] < .00005] = 0
        volumes.append(volume)
    return volumes


# Trace the same sources at two sets of locations. Free-space probes
# store moments of all incoming directions. Receivers on the hardware
# integrate over the actual cosine-weighted hemisphere at the surface.
def trace(points, count, facing=None):
    rays = sphere(count)
    hits = np.zeros(len(points), dtype=np.float32)
    beam = np.empty_like(points)
    if facing is None:
        field = np.zeros((len(sun)+2, len(points), 4), dtype=np.float32)
        down = np.sum(rays[:, 1] < -.34)
    else:
        light = np.zeros((len(points), len(sun)+1), np.float32)
        disc = np.zeros((len(points), 2), np.float32)

    # Independent solid-angle samples over the extended Earth disc.
    k = np.arange(count) + .5
    mu = -1. + .66*np.mod(k*(np.sqrt(2.)-1.), 1.)
    az = 2.*np.pi*np.mod(k*(np.sqrt(3.)-1.), 1.)
    radius = np.sqrt(1.-mu*mu)
    earth = np.stack([radius*np.cos(az), mu, radius*np.sin(az)], -1).astype(np.float32)

    for i, u in enumerate(rays):
        if facing is None:
            origins = points
        else:
            weight = np.sum(facing*u, axis=1)*(4./count)
            front = np.flatnonzero(weight > 0.)
            origins = points[front]
        beam[:len(origins)] = u
        result = scene.run(origins, beam[:len(origins)], query='INTERSECT', output=1)
        dist = result['tfar']
        index = np.flatnonzero((dist < (34. if facing is None else 45.)) & (dist > .003))
        t = dist[index, None]
        normal, reflectance = surface(result, index, u)
        origin = origins[index] + t*u + .006*normal
        if facing is None:
            hits += dist < 12.
            fade = np.minimum(1., (34. - t)/27.)
            if u[1] < -.34:
                field[0, index] += fade*np.append(u, 1.)/down
            # First two terms of the cosine kernel, .25+.5*N.L,
            # integrated over 4*pi with a Lambertian albedo/pi.
            moment = np.append(2*u, 1.)/count
            throughput = fade * reflectance[:, None]
        else:
            receivers = front[index]
            hits[receivers] += weight[receivers]
            if u[1] < -.34:
                disc[front, 0] += weight[front]
                disc[receivers, 1] += weight[receivers]
            throughput = reflectance*weight[receivers]

        for layer in range(len(sun)+1):
            if layer == len(sun):
                direction = earth[i]
                solid_angle = 2.*.66
            else:
                # Filter over a portion of each angular cell. Otherwise
                # one narrow gap lights a whole sector of the sky.
                direction = sun[layer] + .23*rays[(47*i + 34*(layer+1)) % count]
                direction /= np.linalg.norm(direction)
                solid_angle = 1.
            cosine = np.sum(normal*direction, axis=1)
            lit = np.flatnonzero(cosine > .005)
            beam[:len(lit)] = direction
            clear = scene.run(origin[lit], beam[:len(lit)], query='DISTANCE') > 60.
            visible = lit[clear]
            power = solid_angle*cosine[visible]
            if facing is None:
                field[layer+1, index[visible]] += power[:, None]*throughput[visible]*moment
            else:
                light[receivers[visible], layer] += power*throughput[visible]
        if i % 64 == 0:
            print('Probes' if facing is None else 'Receivers', i+1, '/', count, flush=True)

    if facing is not None:
        return light, disc, hits
    return field, hits/count


from surface_fit import ProbeGrid, receivers, calibrate, fit_flood
sizes = [layout['grid'], layout['compactGrid']]
reflected = []
for i, fixture in enumerate(fixtures):
    print('Reflected floodlight', i+1, flush=True)
    reflected.append(floodlight(*fixture, sizes))
p, n = receivers(scene, fixed_points, fixed_faces, sphere(32))
light, disc, obstruction = trace(p+.006*n, 768, n)
for suffix, size, pair in zip(('', '-small'), sizes, zip(*reflected)):
    nx, ny, nz = size
    grid = ProbeGrid(size, layout['probeBox'])
    field, occlusion = trace(grid.positions(), 1024)
    field = field.reshape(len(field), nz, ny, nx, 4)
    smooth(field, occlusion.reshape(nz, ny, nx), .435)
    calibrate(field, grid, p, n, light, disc, obstruction)
    lamps = np.concatenate(pair, axis=2)
    field = np.concatenate([field, lamps[None]])

    # RGB is the signed first moment and alpha is its directionless mean.
    field[0] *= [176., 176., 176., 255.]
    field[1:-1] *= [256., 256., 256., 512.]
    field[-1] *= [4096., 4096., 4096., 8192.]
    field[..., :3] += 128.
    packed = np.rint(field).clip(0, 255).astype(np.uint8)
    # Interleave the tile indices (x, z, y) with the sample positions (z, y, x).
    packed.reshape(2, 3, 3, nz, ny, nx, 4).transpose(1, 3, 2, 4, 0, 5, 6).tofile(base + suffix + '.raw')
