"""Visible reflection of the original silicon blankets. Run with
.work/venv/bin/python tools/cover-glass.py [--stage].

The thick cover sheet separates two thin-film stacks. Integrate the
interference within each stack and store their intensities separately.
Angles are measured in vacuum. Lengths are in nanometres.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def reflect(wavelength, sin2, media, thicknesses):
    """Unpolarized power, including multiple bounces between interfaces."""
    normal = [np.sqrt(n*n-sin2) for n in media]
    phase = [np.exp(4j*np.pi*z*d/wavelength) for z, d in zip(normal[1:], thicknesses)]

    def power(admittance):
        def interface(i):
            a, b = admittance[i:i+2]
            return (a-b)/(a+b)

        # Start at the substrate and propagate toward the incident ray.
        amplitude = interface(len(media)-2)
        for i in reversed(range(len(phase))):
            bounce = phase[i]*amplitude
            r = interface(i)
            amplitude = (r+bounce)/(1+r*bounce)
        return np.abs(amplitude)**2

    return (power(normal)+power([z/(n*n) for z, n in zip(normal, media)]))*.5


def layers(cosine, scale):
    # Visible-range fits to the optical data listed in SOURCES.md.
    wave = np.arange(400, 701, 5)
    d = (550/wave)**2-1
    fluoride = 1.3785+.00616*d
    alumina = 1.6298+.01869*d+.00086*d*d
    titania = np.polyval([.03765, .05114, .19947, 2.43587], d)
    silicon = np.polyval([.5697, .41798, .89021, 4.07778], d)
    silicon = silicon+1j*np.polyval([.28118, .04731, .03293, .02793], d)
    # Spectrolab CR-189215, sections 3.7 and 4. Assume a quarter-wave
    # outer coating at 550 nm, a glass index of 1.52 and index 1.42
    # for the silicone bond. Neglect its weak reflection at the glass.
    sin2 = 1-cosine*cosine
    glass = reflect(wave, sin2, [1., fluoride, 1.52], [100.])
    wafer = reflect(wave, sin2, [1.42, alumina, titania, silicon], [87*scale, 57*scale])
    wafer *= (1-glass)**2/(1-glass*wafer)
    # Three idealized camera responses white-balanced in direct sunlight.
    rgb = np.exp(-.5*((wave[:, None]-[612, 546, 458])/[36, 32, 27])**2)
    weights = rgb/(wave[:, None].astype(float)**5*np.expm1(2490/wave[:, None]))
    weights /= weights.sum(axis=0)
    return glass @ weights, wafer @ weights


def table():
    # Black is perfectly absorbing, white a perfect mirror. Store the
    # square root for extra precision in the low-reflectance region.
    cosine = np.linspace(0, 1, 128)[None, :, None]
    scale = np.linspace(.7, 1.3, 129)[:, None, None]
    glass, wafer = layers(cosine, scale)
    return np.rint(255*np.sqrt(np.vstack([glass, wafer]))).astype('uint8')


if __name__ == '__main__':
    dest = Path('.work' if '--stage' in sys.argv else 'public/models')
    Image.fromarray(table()).save(dest/'glass.webp', lossless=True, method=6)
