"""One physical plate for the port and starboard faces of Harmony and Tranquility.

Heights, albedo and roughness are linear. The four wire assemblies and
the two captive studs align with the positions used in node-panels.ts.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import zoom

out = Path(".work" if "--stage" in sys.argv else "public/models")
out.mkdir(exist_ok=True, parents=True)
W, H = 1024, 1536
u, v = np.meshgrid((np.arange(W, dtype="f")+.5)/W, (np.arange(H, dtype="f")+.5)/H)
x, y = np.minimum(u, 1-u)*.877, np.minimum(v, 1-v)*1.31


def smooth(a, b, q):
    z = np.clip((q-a)/(b-a), 0., 1.)
    return z*z*(3-2*z)


def groove(d, r):
    return np.exp(-((d/r)**2))


def lattice(a, b, step):
    return np.hypot(a, b-np.round(b/step)*step)


# Slight waves in the bright tape where it disappears under the shield.
edge = np.minimum(x, y)
rng = np.random.default_rng(126)
def slack(width, height):
    f = rng.normal(size=(height, width)).astype("f")
    return zoom(f, (H/height, W/width), mode="reflect")


# Gather the foil at irregular intervals where it is clamped. The long
# puckers run across the strip and carry very fine surface wrinkles.
film = np.where(x < y, slack(15, 89), slack(69, 13))
film += .38*np.where(x < y, slack(30, 204), slack(129, 22))
film += .19*slack(226, 371)
x0, y0 = x-.024, y-.027
rim = np.minimum(np.minimum(x0, y0), (x0+y0-.006)*.7071)
plate = smooth(-.0018, .0007, rim)
polish = groove(rim-.002, .0018)
bow = .009*np.sin(8*u+3*v)*np.sin(13*v-5*u)+.003*np.cos(16*v-5*u)
h = .116+.045*film+.011*groove(edge-.004, .003)
h = h*(1-plate)+plate*(.392+bow+.031*polish)
a = .96-.34*groove(rim+.003, .003)+.022*film
a = a*(1-plate)+plate*(.755+.146*polish-.036*groove(rim-.007, .0017)+bow)
r = .686*(1-plate)+plate*(.444+1.6*bow-.1*polish)

# Double rows of closely spaced flush rivets at the flanges. Shorter
# webs flank the pressure fasteners, with a second doubler in the middle.
dx, dy = .0183, .0182
border = lattice(np.abs(x-.100)-dx*.5, y-.105, dy)
mask = (x>.075)&(y>.095)&(y<.61)
dots = np.where(mask, border, 1.)
dots = np.minimum(dots, np.where((x>.094)&(x<.412),
    lattice(y-.146, x-.109, dx), 1.))
middle = lattice(np.abs(y-.655)-dy*.5, x-.143, dx)
dots = np.minimum(dots, np.where(x>.132, middle, 1.))
d = np.hypot(abs(x-.4385)-.049, np.remainder(y-.339+dy*.5, dy)-dy*.5)
dots = np.minimum(dots, np.where((y>.32)&(y<.414), d, 1.))
d = lattice(np.abs(y-.358)-.054, x-.4385, dx)
dots = np.minimum(dots, np.where(x>.39, d, 1.))
d = lattice(np.abs(y-.301)-.018, x-.211, dx)
dots = np.minimum(dots, np.where((x>.201)&(x<.265), d, 1.))
key = groove(dots, .00245)
shoulder = groove(dots-.0025, .00077)
h += .057*key-.018*shoulder
a += -.196*key-.068*shoulder
r -= .198*key


# The shader projects each fastener separately, leaving the surface
# intact under the keep-out areas of individual racks and fixtures.
texture = np.stack([h, a, r], axis=-1)
pixels = np.round(np.clip(texture, 0, 1)*255).astype("uint8")
Image.fromarray(pixels).save(out/"node-shield.webp", lossless=True, method=5)
