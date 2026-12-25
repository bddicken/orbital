"""Precompute a laminar, axisymmetric microgravity liquid bridge.

Run from the project root with the same NumPy/SciPy environment as the
interior bake. The offline solve keeps its cost out of the render loop.
Material data at 25 C from JAXA's MEIS-3 parameter table. Assume a pinned
constant-curvature free surface, negligible buoyancy, fixed end temperatures
and insulated gas boundary. This is a visualization of a steady case, not a
reconstruction of an unsteady flight run.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import spsolve

cell = json.loads(Path('src/station/ryutai/cell.json').read_text())
R = cell['discRadius'] * .001
rho, nu, alpha, slope = 947.25, 2.00e-5, 9.67e-8, 5.85e-5
prandtl = nu / alpha
speed = nu / R * 1e3  # dimensional mm/s
drive = slope * R / (rho * nu ** 2)
diag = lambda a: sp.diags(a, 0, format='csr')


def shape(x):
    p = np.polynomial.Polynomial
    q = p([1.]) - p([1., 0., -1.]) * p(cell['profile'])(p([0., 0., 1.]))
    return q(x), q.deriv(1)(x), q.deriv(2)(x)


def derivative(points, order, reflect=False):
    """Nonuniform centred differences, with regularity on the rotation axis."""
    n = len(points)
    out = sp.lil_matrix((n, n))
    for k in range(n):
        if not k and reflect:
            if order == 2:
                out[k, 0:2] = np.array([-2., 2.]) / (points[1]-points[0])**2
            continue
        offset = min(max(k-1, 0), n-3)
        d = points[offset:offset+3] - points[k]
        func = np.stack([np.ones_like(d), d, d*d / 2])
        out[k, offset:offset+3] = np.linalg.solve(func, np.eye(3)[order])
    return out.tocsr()


def solve(radial):
    # Distances in disc radii. s = r / q(x), 0 <= s <= 1. Cluster
    # points at both discs and at the stress-driven outer surface.
    nx, ns = 2*radial + 1, radial+1
    xs = np.tanh(1.36*np.linspace(-1, 1, nx)) / np.tanh(1.36)
    ss = np.tanh(1.29*np.linspace(0, 1, ns)) / np.tanh(1.29)
    x, s = np.repeat(xs, ns), np.tile(ss, nx)
    q, dq, ddq = shape(x)
    size = len(x)
    eye = sp.eye(size, format='csr')
    a = dq / q
    surface = (s == 1.0)
    wall = (abs(x) == 1.0)
    assert wall.sum() == 2*ns and surface.sum() == nx
    free = surface & ~wall
    inner = (~wall & ~surface).astype(float)
    inside, edge, end = diag(inner), diag(free.astype(float)), diag(wall.astype(float))
    dx = sp.kron(derivative(xs, 1), sp.eye(ns), format='csr')
    ds = sp.kron(sp.eye(nx), derivative(ss, 1, True), format='csr')
    dxx = sp.kron(derivative(xs, 2), sp.eye(ns), format='csr')
    dss = sp.kron(sp.eye(nx), derivative(ss, 2, True), format='csr')

    def laplace(m):
        # dxx + drr + m/r dr, in the mapped meridian plane.
        c = s*(2*a*a - ddq/q) + m/(np.where(s > 0., s, 1.) * q*q)
        return (dxx + diag((1. + m*(s == 0.))/(q*q) + (s*a)**2) @ dss
                - diag(2*s*a) @ dx @ ds + diag(c) @ ds)

    # w = streamfunction / r² and eta = azimuthal vorticity / r
    # stay finite on the axis. The contravariant velocity components
    # are u = dx/dt, v = ds/dt. The streamfunction enforces continuity.
    u = 2*eye + diag(s) @ ds
    v = -diag(s) @ (dx + diag(2*a))
    L = laplace(3)
    poisson = inside @ L + end + edge
    viscous = inside @ L + end + edge
    heat = inside @ laplace(1) / prandtl + end + edge @ (
        diag((1+dq*dq)/q) @ ds - diag(dq) @ dx)
    temp_boundary = (x == -1.).astype(float)
    # At a no-slip end disc use w = w_x = 0 to close eta = -w_xx.
    closure = sp.lil_matrix((size, size))
    for base, direction in ((0, 1), (nx-1, -1)):
        h1, h2 = (xs[base+direction*j]-xs[base] for j in (1, 2))
        for i in range(ns):
            closure[base*ns+i, (base+direction)*ns+i] = 2*h2/((h2-h1)*h1**2)
            closure[base*ns+i, (base+direction*2)*ns+i] = -2*h1/((h2-h1)*h2**2)
    # Free surface, n·D·t is driven by the temperature derivative
    # along the actual curved meniscus. Include its curvature term.
    root = np.sqrt(1+dq*dq)
    slip = closure.tocsr() - edge @ diag(2*ddq/(q*root**2)) @ u
    shear = -(edge @ diag(1/(q*root)) @ dx)
    w, eta = np.zeros(size), np.zeros(size)
    T = spsolve(heat, temp_boundary)

    def equations(w, eta, T, strength):
        adv = inside @ (diag(u @ w) @ dx + diag(v @ w) @ ds)
        residual = np.concatenate([
            poisson @ w + inner*eta,
            slip @ w + (viscous-adv) @ eta + strength*(shear @ T),
            (heat-adv) @ T - temp_boundary,
        ])

        def coupling(field):
            return inside @ (diag(dx @ field) @ u + diag(ds @ field) @ v)
        jacobian = sp.bmat([
            [poisson, inside, None],
            [slip-coupling(eta), viscous-adv, strength*shear],
            [-coupling(T), None, heat-adv],
        ], format='csc')
        return residual, jacobian

    for power in (.05, .18, .42, .71, 1.):
        strength = power * drive * cell['temperatureDifference']
        for iteration in range(16):
            error, jac = equations(w, eta, T, strength)
            current = np.max(abs(error))
            if current < 2e-8:
                break
            dw, de, dt = np.split(spsolve(jac, -error), 3)
            w += dw
            eta += de
            T += dt
        print('load %5.2f, steps %d, residual %.2g, T [%.6g, %.6g], surface %.3f mm/s' %
              (power, iteration, current, T.min(), T.max(), max((u @ w)[free])*speed))
        if current >= 2.e-8:
            raise RuntimeError('Newton iteration failed')
    return xs, ss, w.reshape(nx, ns), T.reshape(nx, ns)


def trajectories(xs, ss, w, temperature, count=64, frames=1024):
    """Parameterize each streamline by a cosine between its turning
    points. The two branches need not be star shaped. Integrate dt
    along each, then store periodic samples equally spaced in time."""
    from scipy.interpolate import RectBivariateSpline, CubicSpline
    from scipy.optimize import minimize
    r = shape(xs)[0][:, None] * ss
    psi = RectBivariateSpline(xs, ss, w*r*r)
    i, j = np.unravel_index(np.argmin(w*r*r), w.shape)
    result = minimize(lambda p: float(psi.ev(*p)), [xs[i], ss[j]], tol=1.e-10,
                      bounds=[(-1., 1.), (0., 1.)])
    center = result.x[0]

    # Equally populated streamlines in a uniform suspension. Volume
    # in the mapped plane is proportional to q(x)^2 s dx ds.
    gap = cell['diameter'] / (2*cell['discRadius'])
    xf, sf = np.linspace(-1.+gap, 1.-gap, 681), np.linspace(0., 1.-gap, 341)
    levels = psi(xf, sf).ravel()
    order = np.argsort(levels)
    # Retain only closed orbits accessible to a finite-size bead.
    # The safety margin covers quantization and temporal interpolation.
    clearance = gap*1.12
    limits = psi.ev(xf, 1.-clearance/shape(xf)[0])
    axial = psi([-1.+clearance, 1.-clearance], sf)
    last = min(limits.min(), axial.min())
    order = order[levels[order] < last]
    cdf = np.cumsum((shape(xf)[0][:, None]**2 * sf).ravel()[order])
    targets = np.interp((np.arange(count)+.5)/count, cdf/cdf[-1], levels[order])

    def radial_extremum(x):
        # The streamfunction has one radial minimum at each station.
        lo, hi = np.zeros_like(x), np.ones_like(x)
        for _ in range(23):
            middle = .5*(hi+lo)
            outside = psi.ev(x, middle, dy=1) > 0.
            hi = np.where(outside, middle, hi)
            lo = np.where(outside, lo, middle)
        return middle

    def turning_point(end):
        hi, lo = np.full(count, end), np.full(count, center)
        for _ in range(39):
            x = .5*(hi+lo)
            outside = psi.ev(x, radial_extremum(x)) > targets
            hi = np.where(outside, x, hi)
            lo = np.where(outside, lo, x)
        return x[:, None]

    x0, x1 = turning_point(-1.), turning_point(1.)
    step = 2*np.pi/2048
    angle = (np.arange(2048)+.5)*step
    x = .5*(x0+x1) - .5*(x1-x0)*np.cos(angle)
    edge = np.where(angle < np.pi, 1., 0.)
    mid = radial_extremum(x)
    for _ in range(30):
        s = .5*(mid+edge)
        outside = psi.ev(x, s) > targets[:, None]
        edge = np.where(outside, s, edge)
        mid = np.where(outside, mid, s)
    q = shape(x)[0]
    u = psi.ev(x, s, dy=1) / (q*q*s)
    dt = .5*(x1-x0) * np.sin(angle) * step / u * (R*R/nu)
    if np.min(dt) <= 0.:
        raise RuntimeError('Unexpected streamline reversal')
    sec = np.cumsum(dt, axis=1) - .5*dt
    sec -= sec[:, 0:1]
    duration = dt.sum(axis=1)
    curves = []
    grid = np.arange(frames)/frames
    for j in range(count):
        meridian = np.stack([x[j], (s*q)[j]], axis=1)
        curve = CubicSpline(np.r_[sec[j]/duration[j], 1.],
                            np.vstack([meridian, meridian[0]]), bc_type='periodic')
        curves.append(curve(grid))
    profile = CubicSpline(xs, temperature[:, -1])(np.linspace(-1., 1., 513))
    points = np.stack(curves)
    print('periods %.1f–%.1f s, surface %.6g–%.6g' %
          (duration.min(), duration.max(), profile.min(), profile.max()))
    assert abs(points[:, :, 0]).max() < 1.-gap and points[:, :, 1].min() > 0.
    assert (points[:, :, 1] < shape(points[:, :, 0])[0]-gap).all()
    return duration, points, profile


def write(path, duration, points, profile):
    # The browser needs no mesh solver or integrator. Periodic cubic
    # interpolation advances 2,000 tracers along these shared paths.
    with open(path, 'wb') as out:
        out.write(b'FPE1')
        out.write(np.array([*points.shape[:2], len(profile), 0], dtype='<u2').tobytes())
        out.write(duration.astype('<f4').tobytes())
        out.write(np.round(points*32767.).astype('<i2').tobytes())
        out.write(np.round(profile.clip(0., 1.)*65535.).astype('<u2').tobytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--grid', type=int, default=80)
    parser.add_argument('--save', type=Path)
    parser.add_argument('--from-fields', type=Path)
    parser.add_argument('--output', type=Path, default=Path('public/data/ryutai.bin'))
    options = parser.parse_args()
    if options.from_fields:
        with np.load(options.from_fields) as stored:
            fields = tuple(stored[k] for k in ['x', 's', 'w', 'T'])
    else:
        fields = solve(options.grid)
    if options.save:
        np.savez(options.save, **dict(zip(['x','s','w','T'], fields)))
    write(options.output, *trajectories(*fields))
