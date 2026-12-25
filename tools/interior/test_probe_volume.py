import unittest
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from probe_volume import cosine, sphere, direct, pack


class MovingLight(unittest.TestCase):
    def test_uniform_radiance_remains_uniform(self):
        # With unit incident radiance the hemisphere integral divided
        # by pi is exactly one for every receiver direction.
        rays=sphere(384)
        coeff=cosine(rays).mean(axis=0)*4
        np.testing.assert_allclose(coeff,[1,0,0,0,0,0,0,0,0],atol=.008)

    def test_projection_turns_with_the_room(self):
        # A baffle hides the diffuser from only the negative-X sample.
        scene=rtcore_scene.EmbreeScene()
        geo=TriangleMesh(scene,np.float32([[-1,-1,.4],[-.13,-1,.4],[-.13,1,.4],[-1,1,.4]]),
                         np.int32([[0,1,2],[0,2,3]]))
        self.assertIsNotNone(geo)
        pts=np.float32([[0,0,0],[-.55,0,0],[.55,0,0],[0,0,1.1]])
        lamp=[dict(at=[0,0,1],u=[.06,0,0],v=[0,-.06,0],power=1.)]
        turn=np.float32([[1,0,0],[0,0,-1],[0,1,0]])
        result=direct(scene,pts,turn,lamp,'lamp')
        self.assertAlmostEqual(4*result[0,0],1/np.pi,delta=.003)
        self.assertFalse(result[[1,3]].any())
        self.assertGreater(result[0,2],result[0,0]*1.98)
        self.assertLess(result[2,1],0)
        self.assertAlmostEqual(result[0,3],0.,delta=.0001)
        lamp[0]['v']=[0,.06,0]
        self.assertFalse(direct(scene,pts[:3],turn,lamp,'lamp').any())

    def test_encoding_preserves_negative_harmonics_and_radiance(self):
        rng=np.random.default_rng(511)
        values=cosine(sphere(256))[:,None]*rng.uniform(.012,6.,(256,1,1))
        values[0]=0
        data=pack(values)
        mean=(data[:,:,:1]/127.5)**2
        moments=data[:,:,1:].view(np.int8)/63.*mean
        self.assertTrue(np.any(moments<0))
        np.testing.assert_allclose(values,np.concatenate((mean,moments),axis=2),atol=.035)
