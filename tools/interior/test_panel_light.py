import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from PIL import Image

from panel_light import bake, columns, hemisphere, obstruction, partition, side


class PanelLight(unittest.TestCase):
    def test_reuse_checks_fixed_faces_emitters_and_saved_image(self):
        with TemporaryDirectory() as folder, patch('panel_light.side', 16), \
                patch('panel_light.obstruction', wraps=obstruction) as trace:
            path = Path(folder) / 'room.bin'
            output = path.with_suffix('.lamps.webp')

            def write(suffix, data):
                path.with_suffix(suffix).write_text(json.dumps(data))

            with path.open('wb') as mesh, path.with_suffix('.rgb').open('wb') as rgb:
                for z in [1., 2.]:
                    np.int32([3, 3]).tofile(mesh)
                    np.float32([[-2, -2, z], [2, -2, z], [0, 2, z]]).tofile(mesh)
                    np.float32([[0, 0, -1]] * 3).tofile(mesh)
                    np.int32([0, 1, 2]).tofile(mesh)
                    np.int32([9, 0]).tofile(rgb)
                    np.ones(9, np.float32).tofile(rgb)
            screen = dict(normal=[0, 0, 1], up=[0, 1, 0], at=[0, 0, 0], width=.2, height=.1)
            write('.json', [])
            write('.grid', dict(displays=1))
            write('.displays', [screen])
            write('.parts', [])
            bake(path)
            original = output.read_bytes()
            bake(path)
            self.assertEqual(trace.call_count, 1)
            output.write_bytes(original[:20])
            bake(path)
            self.assertEqual(output.read_bytes(), original)
            bake(path, force=True)
            self.assertEqual(trace.call_count, 3)
            write('.parts', [dict(first=0, n=3)])
            bake(path)
            self.assertNotEqual(output.read_bytes(), original)
            write('.displays', [dict(screen, width=.3)])
            bake(path)
            self.assertEqual(trace.call_count, 5)
            write('.grid', dict(displays=0))
            bake(path)
            self.assertFalse(output.exists())

    def test_hemisphere_matches_the_receiver_projection(self):
        q = hemisphere()
        np.testing.assert_allclose(np.linalg.norm(q, axis=1), 1., atol=1.e-6)
        self.assertTrue(np.min(q[:, 2]) >= -1.e-6)
        x, y = np.indices((side, side))[::-1]
        uv = (np.column_stack((x.ravel(), y.ravel())) + .5) * (2 / side) - 1
        usable = np.linalg.norm(uv, axis=1) < 1.
        np.testing.assert_allclose(q[usable, :2] / (1 + .35*q[usable, 2:]), uv[usable], atol=1.e-6)

    def test_a_guard_near_the_lens_and_a_rail_at_the_receiver(self):
        # The near guard masks the centre but most of the lens can still
        # see the wall. At the receiver the whole beam meets the thin rail.
        ray = np.float32([[0, 0, 1]])
        for width, distance, expected in [(.023, .05, 2.), (.011, 1., 1.)]:
            scene = rtcore_scene.EmbreeScene()
            p = np.float32([[x*r, y, z] for r, z in [(width, distance), (1., 2.)]
                            for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]])
            mesh = TriangleMesh(scene, p, np.int32([[0, 1, 2], [2, 3, 0], [4, 5, 6], [6, 7, 4]]))
            depth, coverage = obstruction(scene, np.zeros(3), ray, np.array([.1, 0, 0]), np.array([0, .1, 0]))
            self.assertAlmostEqual(depth[0], expected, delta=.001)
            if distance < .1:
                self.assertGreater(coverage[0] >> 5, 0)
                self.assertLess(5 * ((coverage[0] & 31)/31)**2, .10)
            else:
                self.assertEqual(coverage[0], 0)

    def test_two_depths_keep_the_ray_count_and_the_original_median(self):
        # Sweep a rail across each of the thirteen sample points. The two
        # populations can exchange roles as the rail passes the halfway mark.
        hits = np.where(np.arange(13)[:, None] < np.arange(14), .48, 2.8)
        z, packed = partition(hits[::-1])
        np.testing.assert_allclose(z, np.median(hits, axis=0))
        count = packed >> 5
        np.testing.assert_array_equal(count, np.minimum(np.arange(14), np.arange(13, -1, -1)))
        other = 5 * ((packed & 31) / 31.)**2
        for r in [.3, 1., 3.5]:
            fraction = (z >= r) * (13 - count) + (other >= r) * count
            np.testing.assert_array_equal(fraction, (hits >= r).sum(axis=0))

    def test_one_sloped_surface_needs_no_second_depth(self):
        z, packed = partition(np.linspace(.95, .982, 13)[:, None])
        self.assertEqual(packed[0], 0)
        self.assertAlmostEqual(z[0], .966)

    def test_only_fixed_obstructions_block_a_glint(self):
        # A wall, a half-width rack on the right, and a movable cover.
        with TemporaryDirectory() as folder:
            path = Path(folder) / 'room.bin'
            with path.open('wb') as mesh, path.with_suffix('.rgb').open('wb') as rgb:
                # An emissive outer lens can stand in front of the source plane.
                for left, right, z, emissive in [(-2, 2, 2, 0), (0, 2, 1, 0), (-2, 2, .5, 0),
                                                 (-2, 2, .31, 1), (.0018, .0025, .4, 0)]:
                    np.int32([4, 6]).tofile(mesh)
                    np.float32([[left, -2, z], [right, -2, z], [right, 2, z], [left, 2, z]]).tofile(mesh)
                    np.float32([[0, 0, -1]] * 4).tofile(mesh)
                    np.int32([0, 1, 2, 2, 3, 0]).tofile(mesh)
                    np.int32([12, emissive]).tofile(rgb)
                    np.ones(12, np.float32).tofile(rgb)

            def write(suffix, data):
                path.with_suffix(suffix).write_text(json.dumps(data))

            write('.parts', [dict(first=8, n=4)])
            write('.grid', dict(displays=1))
            lamp = dict(u=[.1, 0, 0], v=[0, .05, 0], rgb=[1, 1, 1])
            write('.json', [dict(lamp, at=[0, 0, z]) for z in [.3, .2, 0, .1]] +
                  [dict(lamp, at=[0, 0, 0], independent=True)])
            write('.displays', [dict(normal=[0, 0, 1], up=[0, 1, 0], at=[0, 0, .25], width=.2, height=.1)])
            bake(path)
            with Image.open(path.with_suffix('.lamps.webp')) as image:
                self.assertEqual(image.size, (side * columns, 2 * side))
                pixels = np.asarray(image.getchannel('R')) / 255.
            for i, z in enumerate([0, .1, .2, .3, .25]):
                x = (i % columns) * side + side // 2
                y = (i // columns) * side + side // 2
                # For the first fixture the centre ray hits the wire at
                # .4 m, but the rest of the emitter still sees the rack.
                for offset, wall in [(-3, 2), (0, 1), (2, 1)]:
                    distance = 5 * pixels[y, x + offset]**2
                    self.assertAlmostEqual(distance + z, wall, delta=.025)


if __name__ == '__main__':
    unittest.main()
