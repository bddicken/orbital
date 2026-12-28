"""Correct the probe field against independent, cosine-weighted surface rays."""
import numpy as np
from scipy.sparse import csr_matrix
from scipy.stats import qmc


class ProbeGrid:
    """Pack more samples through the modules than around the outer truss."""
    def __init__(self, size, box):
        self.size = np.array(size)
        self.origin = np.float32(box['min'])
        self.core = np.float32(box['core'])
        self.span = np.float32(box['span'])
        self.extra = np.float32(box['extra'])
        self.pitch = (np.float32(box['max'])-self.origin+self.span*self.extra)/self.size

    def coords(self, points):
        # Mirror nearbyLight in earth-light.glsl, in texel coordinates.
        inside = np.clip(points-self.core, 0., self.span)
        return np.float32((points-self.origin+inside*self.extra)/self.pitch - .5)

    def positions(self):
        # Invert the warp at each texel centre, X varying fastest.
        z, y, x = np.indices(self.size[::-1], dtype=np.float32)
        p = self.origin + (np.column_stack((x.ravel(), y.ravel(), z.ravel()))+.5)*self.pitch
        inside = np.clip((p-self.core)/(1+self.extra), 0., self.span)
        return np.float32(p-inside*self.extra)


def receivers(scene, vertices, triangles, directions, box=None, *, exponent=None):
    """Sample by area, including the backs of thin blankets and radiators."""
    # The work lights have their own small lattices. Sample each one
    # independently so that changing a bracket on the other side of the
    # station does not redistribute the samples in this work area.
    local = box is not None
    if local:
        centre, radius = np.asarray(box[:3]), box[3]*.5+.14
        corners = vertices[triangles]
        overlap = np.all(corners.min(axis=1)<centre+radius, axis=1)
        overlap &= np.all(corners.max(axis=1)>centre-radius, axis=1)
        triangles = triangles[overlap]
        del corners
    a, b, c = vertices[triangles.T]
    area = np.cumsum(np.linalg.norm(np.cross(b-a, c-a), axis=1), dtype=np.float64)
    if not len(area) or area[-1] == 0:
        return vertices[:0], vertices[:0]
    order = exponent if exponent is not None else (17 if local else 19)
    r, x, y, flip = qmc.Sobol(4, seed=5346).random_base2(order).T
    tri = np.searchsorted(area, r*area[-1])
    u, v = np.sqrt(x[:, None]), y[:, None]
    point = np.float32((1.-u)*a[tri] + u*((1.-v)*b[tri]+v*c[tri]))
    normal = np.cross(b[tri]-a[tri], c[tri]-a[tri])
    normal /= np.maximum(1.e-10, np.linalg.norm(normal, axis=1, keepdims=True))
    normal[flip < .33] *= -1.
    if local:
        inside = np.all(np.abs(point+.13*normal-centre)<box[3]*.5, axis=1)
        point, normal = point[inside], normal[inside]

    # Exclude inward-facing surfaces buried in sealed pressure vessels.
    origin = point + .006*normal
    exposed = np.zeros(len(origin), np.float32)
    beam = np.empty_like(origin)
    for direction in directions:
        facing = np.sum(normal*direction, axis=1)
        j = np.flatnonzero(facing > 0.)
        beam[:len(j)] = direction
        if len(j):
            distance = scene.run(origin[j], beam[:len(j)], query='DISTANCE')
            # The local bake has no later solar obstruction mask. Exclude
            # the inside of closed modules and deep cavities here.
            exposed[j] += facing[j]*(distance > (45. if local else 5.))
    keep = exposed > .14
    return point[keep], normal[keep]


def stencil(coords, shape):
    """Eight trilinear weights per receiver, omitting unused columns."""
    xyz = np.clip(coords, 0., shape-1.0001)
    low = np.int32(xyz)
    fraction = np.float32(xyz-low)
    step = np.indices((2, 2, 2)).reshape(3, 8).T
    x, y, z = np.moveaxis(low[:, None, :]+step, -1, 0)
    index = x + shape[0]*(y + shape[1]*z)
    weight = np.prod(np.where(step, fraction[:, None, :], 1.-fraction[:, None, :]), axis=2)
    probes, columns = np.unique(index.ravel(), return_inverse=True)
    matrix = csr_matrix((weight.ravel(), columns, np.arange(len(xyz)+1)*8),
                        shape=(len(xyz), len(probes)))
    return probes, matrix


def correct(weights, slope, error, damping):
    """Fit a small correction to the moments, not a new light field.

    Distribute the residual back along each receiver's gradient and its
    eight interpolation weights. Damping preserves the original free-space
    solution wherever the surfaces only constrain a few directions.
    """
    spread = weights.T.tocsr()
    size = (weights.shape[1], 4, error.shape[1])
    change = np.zeros(size, np.float32)
    step = 1./((spread @ np.sum(slope*slope, axis=1))[:, None, None]+damping)
    for _ in range(8):
        sampled = (weights @ change.reshape(size[0], -1)).reshape(len(error), 4, -1)
        residual = error - np.sum(sampled*slope[:, :, None], axis=1)
        update = spread @ (slope[:, :, None]*residual[:, None, :]).reshape(len(error), -1)
        change += step*(update.reshape(size) - damping*change)
    return change


def fit_sky(weights, mask, normal, disc):
    # Linearize blockedEarth in earth-light.glsl. A silhouette can vary
    # much faster than the lattice, so limit its influence on neighbours.
    sample = weights @ mask
    v, m = sample[:, :3], np.maximum(.004, sample[:, 3])
    d = np.sum(v*normal, axis=1)
    q = (3.*d*d - np.sum(v*v, axis=1))/m
    predicted = 1.35*sample[:, 3] + 2.5*d + .45*q
    y = normal[:, 1]
    denom = np.maximum(.19, 1.-1.62*y+.51*y*y)
    whole, hidden = disc.T
    target = denom*np.minimum(.98, hidden/np.maximum(.0001, whole))
    gain = np.minimum(1., 3.*whole/denom)
    gain /= np.sqrt(np.maximum(1., np.abs((target-predicted)*gain)/.15))
    grad = (2.5+2.7*d/m)[:, None]*normal - .9*v/m[:, None]
    slope = np.column_stack((grad, 1.35-.45*q/m))
    mask += correct(weights, slope*gain[:, None], ((target-predicted)*gain)[:, None], 4.)[:, :, 0]

    # Both the hidden and unobstructed parts must fit inside the Earth
    # disc. Its mean direction is (0, -.67, 0) and its rim lies at -.34.
    mass = np.clip(mask[:, 3], 0., 1.)
    y = np.clip(mask[:, 1], np.maximum(-mass, -.67+.34*(1.-mass)),
                np.minimum(-.34*mass, 1.-mass-.67))
    extent = np.minimum(mass*mass-y*y, (1.-mass)**2-(.67+y)**2)
    lateral = mask[:, 0]**2 + mask[:, 2]**2
    mask[:, ::2] *= np.sqrt(np.clip(extent/np.maximum(.00001, lateral), 0., 1.))[:, None]
    mask[:, 1], mask[:, 3] = y, mass
    return mask


def fit_flood(volume, coords, normal, target):
    """Correct the diffuse lobe used by workBounce in work-light.glsl."""
    probes, weights = stencil(coords, np.array(volume.shape[2::-1]))
    field = volume.reshape(-1, 4)
    moments = field[probes]
    sample = weights @ moments
    v, m = .5*sample[:, :3], np.maximum(1./8192., sample[:, 3])
    d = np.sum(v*normal, axis=1)
    q = (3.*d*d-np.sum(v*v, axis=1))/m
    predicted = .94*sample[:, 3] + 1.94*d + .42*q
    # Do one damped correction. Limit leverage from a bright reflector
    # behind a thin obstruction that a single cell cannot resolve.
    error = target-predicted
    error[(target < .00001) & (predicted < 0.)] = 0.
    gain = np.sqrt(.004/np.maximum(.004, np.abs(error)))
    grad = (.97+1.26*d/m)[:, None]*normal - .42*v/m[:, None]
    slope = np.column_stack((grad, .94-.42*q/m))
    moments += correct(weights, slope*gain[:, None], (error*gain)[:, None], .5)[:, :, 0]
    field[probes] = bounded(moments)


def bounded(moments):
    """The first moment stores twice the direction times the mean."""
    moments[:, 3] = np.maximum(0., moments[:, 3])
    length = np.linalg.norm(moments[:, :3], axis=1)
    scale = np.minimum(1., 2.*moments[:, 3]/np.maximum(1.e-7, length))
    moments[:, :3] *= scale[:, None]
    return moments


def calibrate(field, grid, p, n, light, disc, obstruction):
    # Match the shader's bias toward open space. Keep deeply recessed
    # or enclosed faces from darkening a nearby exterior surface.
    keep = obstruction < .984
    coords = grid.coords(p[keep]+.34*n[keep])
    probes, weights = stencil(coords, grid.size)
    field = field.reshape(len(field), -1, 4)
    field[0, probes] = fit_sky(weights, field[0, probes], n[keep], disc[keep])

    # All Sun directions and the Earth share the same receiver cosine
    # kernel. Fit them together and project back into the range
    # of moments of a non-negative source (the first moment stores 2*u).
    moments = field[1:, probes].transpose(1, 2, 0).copy()
    sample = (weights @ moments.reshape(len(probes), -1)).reshape(len(coords), 4, -1)
    slope = np.column_stack((.68*n[keep], np.full(len(coords), .91, np.float32)))
    estimate = np.sum(slope[:, :, None]*sample, axis=1)
    target = light[keep]
    error = target-estimate
    error[(target < .00002) & (estimate < 0.)] = 0.
    damping = np.full(light.shape[1], 8., np.float32)
    damping[-1] = 2.  # Earth is an extended, smoother source.
    moments += correct(weights, slope, error, damping)
    field[1:, probes] = bounded(moments).transpose(2, 0, 1)
