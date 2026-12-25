"""Checks for the instrument lighting bake and the shader's atlas addresses."""
import unittest
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from signal_light import pack, light


def read_pixel(atlas,x,y,tile):
    u,v=atlas[y//tile,x//tile,:2]
    if not u:return np.zeros(3,np.uint8)
    return atlas[257+int(v)*(tile+2)+y%tile,1+(int(u)-1)*(tile+2)+x%tile]


class Indicators(unittest.TestCase):
    def test_table_keeps_colors_and_energy(self):
        field=np.zeros((96,192,3),np.uint8)
        field[31:51,14:35]=[100,200,20]
        field[34,168]=[200,0,0]
        for compact,tile in [(False,16),(True,8)]:
            atlas=pack(field,compact)
            scale=2 if compact else 1
            np.testing.assert_array_equal(read_pixel(atlas,16//scale,32//scale,tile),[100,200,20])
            np.testing.assert_array_equal(read_pixel(atlas,168//scale,34//scale,tile),
                                          [100 if compact else 200,0,0])
            np.testing.assert_array_equal(read_pixel(atlas,128//scale,18//scale,tile),[0,0,0])
            # The last sample of one tile interpolates with its neighbor.
            i,j=atlas[2,0,:2]
            self.assertTrue(i)
            np.testing.assert_array_equal(atlas[257+int(j)*(tile+2),1+(int(i)-1)*(tile+2)+tile],[100,200,20])

    def test_lens_illuminates_bezel_but_not_beyond_baffle(self):
        scene=rtcore_scene.EmbreeScene()
        points=np.float32([[.01,-.02,-.004],[.01,.02,-.004],[.01,0,.03]])
        mesh=TriangleMesh(scene,points,np.int32([[0,1,2]]))
        lamp=dict(at=[0,0,.007],normal=[0,0,1],r=.003,rgb=[.1,.6,.2])
        samples=np.float32([[-.008,0,0],[-.024,0,0],[.024,0,0],[-.12,0,0],
                            [.004,0,0]])
        n=np.tile(np.float32([0,0,1]),(5,1))
        n[-1]*=-1
        spill=light(scene,samples,n,lamp)
        self.assertGreater(spill[0,1],spill[1,1])
        self.assertGreater(spill[1,1],0.)
        np.testing.assert_allclose(spill[0,1]/spill[0,0],6,atol=1.e-5)
        np.testing.assert_array_equal(spill[2:],0.)
        del mesh,scene


if __name__=='__main__':
    unittest.main()
