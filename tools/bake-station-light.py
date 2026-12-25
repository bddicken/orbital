"""First diffuse bounce and obstruction of the Earth disc. Requires numpy,
scipy and embreex. Invoke through tools/build-station-light.ts."""
import json
import sys
import numpy as np
from scipy.ndimage import gaussian_filter
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

_, base, *params = sys.argv
nx, ny, nz = map(int, params[:3])
center = np.array(params[3:6], dtype=np.float32)
pitch = float(params[6])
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
geo = TriangleMesh(scene, np.concatenate(vertices), np.concatenate(faces))

# Fixed lights can share a single depth array. Rays have
# unit forward component, so the Embree distance is axial depth in m.
def work_lights(size, fixtures):
    grid = (np.arange(size, dtype=np.float32) + .5) * (3. / size) - 1.5
    x, y = np.meshgrid(grid, grid)
    screen = np.stack((x, y, np.ones_like(x)), axis=-1).reshape(-1, 3)
    depth = np.empty((len(fixtures), len(fixtures[0][2]), size*size), dtype='<u2')
    for i, (center, matrix, samples) in enumerate(fixtures):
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

work_lights(int(params[7]), json.loads(params[8]))
if params[9] == 'lights':
    sys.exit()

coords = np.indices((nz, ny, nx), dtype=np.float32)
probes = np.ascontiguousarray(np.stack(coords[::-1], axis=-1).reshape((-1, 3)))
probes -= [(nx-1)/2, (ny-1)/2, (nz-1)/2]
probes *= pitch
probes += center

count = 192
k = np.arange(count) + .5
y = 1 - 2*k/count
r = np.sqrt(1-y*y)
rays = np.stack([r*np.cos(k*2.39996323), y, r*np.sin(k*2.39996323)], -1).astype(np.float32)
sun = np.repeat(np.eye(3, dtype=np.float32), 2, axis=0)
sun[1::2] *= -1
field = np.zeros((7, len(probes), 4), dtype=np.float32)
hits = np.zeros(len(probes), dtype=np.float32)
beam = np.empty_like(probes)
down = np.sum(y < -.34)

for i, u in enumerate(rays):
    beam[:] = u
    result = scene.run(probes, beam, query='INTERSECT', output=1)
    dist = result['tfar']
    hits += dist < 12.
    index = np.where((dist < 22.) & (dist > .003))[0]
    t = dist[index, None]
    fade = np.minimum(1., (22. - t)/15.)
    if u[1] < -.34:
        field[0, index] += fade * np.append(u, 1.)/down
    # For each visible piece of hull find which principal lighting
    # directions can reach it. Its geometric normal faces the probe.
    normal = result['Ng'][index]
    normal /= np.maximum(1.e-10, np.linalg.norm(normal, axis=1, keepdims=True))
    normal[np.sum(normal*u, axis=1) > 0.] *= -1
    origin = probes[index] + t*u + .009*normal
    # The hemispherical cosine kernel's first two terms are .25+.5*N.L.
    # The sphere contributes 4*pi and the assumed diffuse reflectance .44/pi.
    moment = np.append(2*u, 1.)*(.44/count)
    for layer, direction in enumerate(sun, 1):
        cosine = np.sum(normal*direction, axis=1)
        lit = np.where(cosine > .01)[0]
        beam[:len(lit)] = direction
        clear = scene.run(origin[lit], beam[:len(lit)], query='DISTANCE') > 35.
        visible = lit[clear]
        field[layer, index[visible]] += cosine[visible, None]*fade[visible]*moment
    if i % 32 == 0:
        print('Reflected light', i+1, '/', count, flush=True)

# Do not smear the black interior of a sealed module into free space.
valid = np.clip((.94-hits/count)*6., 0., 1.).reshape(nz, ny, nx)
norm = np.maximum(.01, gaussian_filter(valid, .54))
field = field.reshape(7, nz, ny, nx, 4)
for volume in field:
    for j in range(4):
        volume[..., j] = gaussian_filter(volume[..., j]*valid, .54)/norm

# RGB is the signed first moment and alpha is its directionless mean.
field[0] *= [176., 176., 176., 255.]
field[1:] *= [508., 508., 508., 1020.]
field[..., :3] += 128.
packed = np.rint(field).clip(0, 255).astype(np.uint8)
packed.transpose(1, 0, 2, 3, 4).tofile(base + '.raw')
