"""Fit the RGB extinction coefficients shared by the Sun, sky and air table.

Inputs in order are the CIE 1931 2° observer CSV, TSIS-1 HSRS 0.1 nm CSV
and the July 2013 Serdyuchenko ozone ZIP. See SOURCES.md for the data.
This is an optional calibration step. The asset build uses the fitted
constants in src/render/air.ts and needs none of the original spectra.
"""
from io import BytesIO
from sys import argv
from zipfile import ZipFile

import numpy as np
from scipy.optimize import least_squares


def spectrum(observer, solar, cross_sections):
    data = np.loadtxt(observer, delimiter=",")
    wavelengths = data[:, 0]
    assert np.array_equal(wavelengths, np.arange(360, 831))

    def bins(vacuum, value):
        # Average high-resolution measurements in 1 nm observer bands.
        edges = np.arange(359.5, 831) * 1.000277
        area = np.diff(vacuum) * (value[1:] + value[:-1]) * .5
        integral = np.interp(edges, vacuum, np.r_[0, np.cumsum(area)])
        return np.diff(integral) / np.diff(edges)

    sun = np.loadtxt(solar, delimiter=",", skiprows=1, usecols=(0, 1))
    energy = bins(*sun.T)
    # Convert XYZ to linear sRGB, balancing a white object in unobscured
    # sunlight. Keep the signed weights until after integration.
    rgb = np.array([[3.2404542, -1.5371385, -.4985314],
                    [-.969266, 1.8760108, .041556],
                    [.0556434, -.2040259, 1.0572252]])
    response = energy[:, None] * (data[:, 1:] @ rgb.T)
    response /= response.sum(axis=0)

    # Hansen and Travis optical thickness at sea level, exponential
    # scale height 8 km. The ozone triangle has 15 km equivalent depth.
    u = (1000 / wavelengths) ** 2
    rayleigh = .008569 * u**2 * (1 + .0113 * u + .00013 * u**2) / 8
    with ZipFile(cross_sections) as archive:
        raw = archive.read("SerdyuchenkoGorshelevVersionJuly2013.dat")
    start = raw.index(b"\n213,33\t")
    rows = np.loadtxt(BytesIO(raw[start:].replace(b",", b".")), usecols=(0, 7, 8))
    # Interpolate the 233 K and 223 K columns to 229.15 K. The measured
    # cross sections use cm² per molecule. Take 300 Dobson units.
    sigma = bins(rows[:, 0], .615 * rows[:, 1] + .385 * rows[:, 2])
    ozone = sigma * 300 * 2.687e16 / 15
    return np.stack([rayleigh, ozone]), response


def columns(height):
    # Integrate out to space from one altitude. Include rays that dip
    # back through the stratosphere before reaching the observer.
    r = 6378.137 + height
    above = r * np.array([1, .75, .5, .3, .2, .1, .05, .02, 0])
    dip = height - np.arange(0, min(height, 44), 2)
    b = np.r_[above, -np.sqrt(dip * (2 * r - dip))]
    top = 6378.137 + 112
    step = ((np.sqrt((top - r) * (top + r) + b * b) - b) / 512)[:, None]
    t = step * (np.arange(512) + .5)
    h = np.sqrt(r * r + t * (t + 2 * b[:, None])) - 6378.137
    air = np.exp(-h / 8)
    ozone = np.maximum(0, 1 - abs(h - 25) / 15)
    return np.c_[np.sum(step * air, axis=1), np.sum(step * ozone, axis=1)]


def fit(extinction, observer):
    # For direct light use one path. For single scattering pair the
    # incident and outgoing paths through the same scattering point.
    paths = [columns(h) for h in (0, 1, 2, 5, 7, 10, 14, 18, 21, 25, 29, 33, 37, 41, 50, 71, 112)]
    direct = np.concatenate(paths)
    paired = np.concatenate([(p[None, :] + p[:11, None]).reshape(-1, 2) for p in paths])
    beam = np.exp(-direct @ extinction) @ observer
    ray = extinction[0]
    scattered = (np.exp(-paired @ extinction) * ray) @ observer
    thin = ray @ observer

    def error(k, c):
        a = np.exp(-direct @ k) - beam[:, c]
        b = (k[0] * np.exp(-paired @ k) - scattered[:, c]) / thin[c]
        # Give the direct beam twice the weight of the normalized
        # scattered radiance, independent of the number of ray pairs.
        return np.r_[a, .5 * np.sqrt(len(a) / len(b)) * b]

    return np.array([least_squares(error, [thin[i], .001], args=(i,), bounds=(0, 1)).x
                     for i in range(3)]).T


if __name__ == "__main__":
    for name, row in zip(("rayleigh", "ozone"), fit(*spectrum(*argv[1:]))):
        print(name, np.round(row, 7))
