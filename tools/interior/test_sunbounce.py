"""Regressions for window transfer and working display illumination."""
import unittest

from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import numpy as np
from scipy.sparse import csr_matrix

from radiance import illuminate
from screen_light import encode as screen_weights, tiles
from sunbounce.clustering import pack, unpack, encode
from sunbounce.sun import directions, sunlit

pane=dict(center=[0,0,1],outward=[0,0,1],up=[0,1,0],bottom=.64,top=.4,height=.4,round=False)


class TestSunbounce(unittest.TestCase):
    def test_equal_area_coordinates(self):
        n=33
        for spec in [pane,dict(pane,outward=[1,0,0],up=[0,0,1])]:
            d=directions(spec,n)
            z=np.array(spec['outward'])
            up=np.array(spec['up'])
            x,y=np.meshgrid(*([np.linspace(-1,1,n)]*2))
            height=(d@z).reshape(x.shape)
            self.assertTrue(np.allclose(np.linalg.norm(d,axis=1),1,atol=3.e-7))
            ok=height>0
            for axis,expected in [(up,y),(np.cross(z,up),x)]:
                projected=(d@axis).reshape(x.shape)[ok]/np.sqrt(1+height[ok])
                np.testing.assert_allclose(projected,expected[ok],atol=3.e-7)

    def test_gasket_shadow_taper_and_facing(self):
        # A small square of metal between the sample points and the pane.
        scene=rtcore_scene.EmbreeScene()
        mesh=TriangleMesh(scene,np.array([[-.04,-.04,.5],[.04,-.04,.5],[.04,.04,.5],[-.04,.04,.5]],np.float32),
                          np.array([[0,1,2],[2,3,0]],np.int32))
        point=np.array([[0,0,0],[.26,-.18,0],[.26,.18,0],[.16,0,0],[.16,0,1.4],[.16,0,0]],np.float32)
        normal=np.tile(np.array([[0,0,1]],np.float32),(len(point),1))
        normal[-1]*=-1
        center=sunlit(scene,pane,point,normal,9).toarray()[40]
        np.testing.assert_array_equal(center,[0,1,0,1,0,0])
        circle=sunlit(scene,dict(pane,round=True),point,normal,9).toarray()[40]
        np.testing.assert_array_equal(circle,[0,0,0,1,0,0])
        del mesh

    def test_tile_boundaries_and_orientation(self):
        rng=np.random.default_rng(72)
        for size,ch in [(33,7),(25,2),(25,1)]:
            values=rng.integers(0,256,size=(64,ch*size*size),dtype=np.uint8)
            packed=pack(values,size)
            self.assertEqual(packed.shape[1],(size+3)*16*ch)
            np.testing.assert_array_equal(unpack(packed,size,ch),values)

    def test_identical_directions_retain_relative_energy(self):
        # Exactly two receiver populations, each seeing only one window.
        labels=np.arange(96)%2
        gain=np.linspace(.01,.87,96,dtype=np.float32)
        receivers=csr_matrix((gain,(np.arange(len(labels)),labels)),shape=(96,2))
        light=np.zeros((2,50),np.float32)
        light[0,12]=.94
        light[1,26:34]=.53
        points,curves=encode(receivers,csr_matrix(light),2,rank=2)
        index=points[:,0].astype(int)+32*points[:,1].astype(int)
        recovered=(points[:,2:3]/255*curves[index]/255)**2
        expected=gain[:,None]*light[labels]
        self.assertLess(np.max(np.abs(recovered-expected)),.006)
        self.assertTrue(np.all(recovered[expected==0]==0))

    def test_display_tiles_light_the_keyboard_side_only(self):
        display=dict(at=[0,0,0],width=.284,height=.147,normal=[0,0,1],up=[0,1,0])
        lamps=tiles(display)
        self.assertAlmostEqual(sum(lamp['power'] for lamp in lamps),.284*.147)
        # Identical receiving planes on opposite sides of the LCD.
        p=np.array([[0,0,.21],[0,0,-.21],[2,2,2],[2,2,3],[2,3,3]],np.float32)
        n=np.array([[0,0,-1],[0,0,1],[1,0,0],[1,0,0],[1,0,0]],np.float32)
        f=np.array([[2,3,4]],np.int32)
        l,_=illuminate(p,n,f,np.zeros_like(p),lamps,isolated=True)
        self.assertGreater(float(l[0,0]),.14)
        self.assertEqual(float(l[1,0]),0.)

    def test_larger_rooms_preserve_total_irradiance(self):
        rng=np.random.default_rng(282)
        src=rng.uniform(0,.036,size=(12,1024)).astype(np.float32)
        src[:,0]=0
        original=src.copy()
        a,b,c,d=screen_weights(src).T
        np.testing.assert_array_equal(original,src)
        np.testing.assert_allclose((b/255)**2+(d/255)**2,src.sum(axis=0),atol=.004)
        self.assertTrue(np.all(a[1:]!=c[1:]))
        sparse=screen_weights(src[:4])
        np.testing.assert_allclose((sparse.T/255)**2,src[:4],atol=.001)


if __name__=='__main__':
    unittest.main()
