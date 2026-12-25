import unittest

import numpy as np
from sky_reflections import directions, returned


class Scene:
    def __init__(self, face):
        self.face = face

    def run(self, origins, rays, **_options):
        n = len(rays)
        return {'primID': np.full(n, self.face), 'u': np.zeros(n), 'v': np.zeros(n)}


class TestSkyReflections(unittest.TestCase):
    def test_lobes_are_normalized_and_broaden_with_roughness(self):
        width = []
        for size in (32, 16, 8, 4):
            rays, weights = directions(size, 192)
            np.testing.assert_allclose(np.linalg.norm(rays, axis=1), 1., atol=1e-6)
            self.assertAlmostEqual(float(weights.sum()), 1, places=6)
            self.assertTrue((weights > 0).all())
            width.append(float(np.linalg.norm(weights @ rays[:len(weights)])))
        self.assertTrue(all(a > b for a, b in zip(width, width[1:])))

    def test_visible_color_and_dark_aperture(self):
        vertices = np.tile([.05, .8, .17], (3, 1)).astype(np.float32)
        field = np.tile([255, 128, 0], (3, 1)).astype(np.uint8)
        rays, weights = directions(4, 16)
        def bounce(face):
            return returned(Scene(face), np.array([[0, 1, 2]]), vertices, field, rays, weights)
        images = bounce(0)
        for i, amount in enumerate([1, (128/255)**2, 0]):
            target = np.broadcast_to(vertices[0]*2.23*amount, images[i].shape)
            np.testing.assert_allclose(images[i], target, atol=1e-6)
        self.assertFalse(bounce(-1).any())

