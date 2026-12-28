"""Run with python -m unittest discover -s tools -p test_station_light.py."""
import unittest

import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

from surface_fit import ProbeGrid, calibrate, fit_flood, receivers, stencil
from window_transfer import octahedron, returned, sky_rays, sky_visibility


class StationLight(unittest.TestCase):
    def test_variable_density_grid_inverts_the_shader_lookup(self):
        size = [17, 14, 12]
        grid = ProbeGrid(size, dict(min=[-17, -9, -11], max=[12, 3, 11],
                                    core=[-5, -4, -2], span=[9, 5, 6], extra=[.7, 2., 1.5]))
        xyz = np.indices(size[::-1])[::-1].reshape(3, -1).T
        points = grid.positions()
        np.testing.assert_allclose(grid.coords(points), xyz, atol=2.e-6)
        central = points.reshape(*size[::-1], 3)[6, 7, :, 0]
        spacing = np.diff(central)
        self.assertAlmostEqual(spacing.max()/spacing.min(), 1.7, places=5)

    def test_trilinear_stencil_uses_the_volume_texture_axis_order(self):
        size = np.array([5, 4, 3])
        xyz = np.indices(size[::-1])[::-1].reshape(3, -1).T
        at = np.array([[2.1, .3, 1.8], [.1, 2.5, .5], [4., 0., 0.]])
        rows, weights = stencil(at, size)
        np.testing.assert_allclose(weights @ xyz[rows], at, atol=.00011)

    def test_only_exposed_surfaces_constrain_the_light_field(self):
        field = np.zeros((8, 5, 5, 5, 4), np.float32)
        normal = np.float32([[0, -1, 0], [1, 0, 0]])
        point = np.float32([[0, 0, 0], [1, 1, 1]])-.34*normal
        value = np.full((2, 7), .26, np.float32)
        disc = np.float32([[.88, .83], [.25, .25]])
        grid = ProbeGrid([5]*3, dict(min=[-2.5]*3, max=[2.5]*3, core=[0]*3, span=[0]*3, extra=[0]*3))
        calibrate(field, grid, point, normal, value, disc, np.float32([.4, 1.]))
        self.assertTrue(np.all(field[1:, 2, 2, 2, 3] > 0.))
        self.assertTrue(np.all(field[1:, 2, 2, 2, 1] < 0.))
        self.assertEqual(np.count_nonzero(field[:, 3:, 3:, 3:]), 0)
        vector, power = field[1:, ..., :3], field[1:, ..., 3]
        self.assertTrue(np.all(np.linalg.norm(vector, axis=-1) <= 2.*power+1.e-6))
        cover = field[0, 2, 2, 2]
        self.assertGreater(cover[3], 0.)
        self.assertLessEqual(cover[1], -.34*cover[3]+1.e-6)

    def test_distant_hardware_does_not_move_local_work_light_samples(self):
        # The broad triangle crosses the box, but all three of its
        # vertices lie outside. A vertex-only overlap test loses it.
        points = np.float32([[-2, -2, 0], [2, -2, 0], [0, 2, 0],
                             [8, -2, 0], [12, -2, 0], [10, 2, 0]])
        faces = np.int32([[3, 4, 5], [0, 1, 2]])
        scene = rtcore_scene.EmbreeScene()
        sheet = TriangleMesh(scene, points, faces)
        def sample(triangles):
            return receivers(scene, points, triangles, np.float32([[0, 0, 1], [0, 0, -1]]),
                             [0, 0, 0, 2], exponent=9)
        p, n = sample(faces[1:])
        other, normals = sample(faces)
        self.assertGreater(len(p), 100)
        self.assertTrue(np.all(np.abs(p)<1.))
        self.assertEqual(set(n[:, 2]), {-1., 1.})
        np.testing.assert_array_equal(other, p)
        np.testing.assert_array_equal(normals, n)
        self.assertEqual(len(sample(faces[:1])[0]), 0)

    def test_work_light_correction_respects_direction_and_range(self):
        volume = np.zeros((5, 5, 5, 4), np.float32)
        coords = np.float32([[2, 2, 2], [2, 2, 2], [0, 1, 0]])
        normals = np.float32([[0, 0, -1], [0, 0, 1], [0, -1, 0]])
        fit_flood(volume, coords, normals, np.float32([.004, 0., 0.]))
        x, y, z, mean = volume[2, 2, 2]
        self.assertLess(z, 0.)
        self.assertGreater(mean, 0.)
        self.assertLessEqual(abs(z), 2.*mean)
        self.assertEqual(np.count_nonzero(volume), 2)

    def test_light_can_return_from_the_back_of_a_blanket_only_when_lit(self):
        directions = octahedron(5)
        np.testing.assert_allclose(np.linalg.norm(directions, axis=1), 1., atol=1.e-6)
        np.testing.assert_equal(directions[[0, 12]], [[0, 1, 0], [0, -1, 0]])
        # A two-sided sheet normal to +Z fills the bore. The observer is
        # on its red back, with no line of sight to the blue front.
        scene = rtcore_scene.EmbreeScene()
        points = np.float32([[-12, -12, 1], [12, -12, 1], [0, 12, 1]])
        sheet = TriangleMesh(scene, points, np.int32([[0, 1, 2]]))
        colors = np.uint8([[[0, 0, 255], [255, 0, 0]]])
        port = dict(center=[0, 0, 0], axes=np.eye(3), round=True,
                    height=1., bottom=1., depth=.7, cut=0., rays=[0, 0, 1, 1])
        self.assertEqual(sky_visibility(scene, *sky_rays(port))[0], 0.)
        light = returned(port, scene, colors, scene, np.float32([[0, 0, -1], [0, 0, 1]]))
        np.testing.assert_allclose(light, [[1, 0, 0], [0, 0, 0]], atol=.001)


if __name__ == '__main__':
    unittest.main()
