"""Fit station sunlight at the limb. Pass SerdyuchenkoGorshelev5digits_latest.dat.

See SOURCES.md for the ozone measurements, colour model and assumptions.
The app only uses the resulting six extinction coefficients in solar.ts.
"""
import sys

import numpy as np
from scipy.optimize import least_squares


def sunlight(nm):
    # Smooth approximation of the CIE 1931 observer by Wyman et al.
    def band(centre, left, right):
        z = (nm - centre) * np.where(nm < centre, left, right)
        return np.exp(-.5 * z * z)

    x = (.362 * band(442, .0624, .0374) + 1.056 * band(599.8, .0264, .0323)
         - .065 * band(501.1, .049, .0382))
    y = .821 * band(568.8, .0213, .0247) + .286 * band(530.9, .0613, .0322)
    z = 1.217 * band(437, .0845, .0278) + .681 * band(459, .0385, .0725)
    xyz_to_rgb = np.array([[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415],
                           [.0557, -.2040, 1.057]])
    power = nm**-5 / np.expm1(14387768 / (nm * 5778))
    rgb = np.column_stack((x, y, z)) * power[:, None] @ xyz_to_rgb.T
    # Relative to the unobscured disc, whose colour is applied separately.
    return rgb / rgb.sum(axis=0)


def fit(file):
    nm = np.arange(360., 831.)
    rgb = sunlight(nm)
    # Average the 223 K measurements over 1 nm bins. The triangular
    # ozone layer integrates to 15 km at peak concentration (300 DU).
    wavelength, cross = np.loadtxt(file, skiprows=45, usecols=(0, 8), unpack=True)
    grid = nm[:, None] + (np.arange(100) - 49.5) * .01
    ozone = np.interp(grid, wavelength, cross).mean(axis=1) * (300 * 2.687e16 / 15)
    rayleigh = .013558 * (550 / nm)**4
    h = np.arange(0., 61., .125)[:, None]
    r = 6378.137 + h
    air = np.sqrt(2 * np.pi * r * 8) * np.exp(-h / 8)
    haze = np.sqrt(2 * np.pi * r * 1.2) * np.exp(-h / 1.2) * .00444

    def ramp(top):
        return np.maximum(0, top - h)**1.5

    layer = (4 / 45) * np.sqrt(2 * r) * (ramp(40) - 2 * ramp(25) + ramp(10))

    def transmitted(a, b, depth):
        return np.exp(-air * a - haze - layer * b * depth)

    # Also fit a range of ozone columns to separate the two absorbers.
    targets = {d: np.maximum(0, transmitted(rayleigh, ozone, d) @ rgb)
               for d in (.65, .85, 1., 1.15, 1.35)}

    def errors(coeff):
        # Give dim rays some influence without overweighting total eclipse.
        return np.concatenate([((transmitted(coeff[:3], coeff[3:], d) - target)
                                / np.sqrt(.001 + target)).ravel() * (1 if d == 1 else .37)
                               for d, target in targets.items()])

    solution = least_squares(errors, [.006, .014, .033, .001, .002, .0001], bounds=(0, np.inf))
    if not solution.success:
        raise RuntimeError(solution.message)
    return solution.x


if __name__ == '__main__':
    beam = fit(sys.argv[1])
    print('beamRayleigh', beam[:3].round(6))
    print('beamOzone', beam[3:].round(6))
