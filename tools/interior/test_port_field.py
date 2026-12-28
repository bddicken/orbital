import unittest
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from port_field import directions, pane


class PortField(unittest.TestCase):
    def test_round_trip_from_texel_to_mirror_and_back(self):
        # A tilted window with three different axes. The shader uses the
        # projected direction in the glass basis, with extra centre detail.
        basis=np.float32([[.8,.6,0.],[0.,0.,1.],[.6,-.8,0.]])
        n=128
        for k in [1.,3.25]:
            disk,rays,z=directions(*basis,n,k)
            d=rays@basis.T
            np.testing.assert_allclose(d[:,2:],z,atol=3e-7)
            d/=np.linalg.norm(d,axis=1,keepdims=True)
            uv=d[:,:2]/(1+d[:,2:])
            uv*=k/(1+(k-1)*np.linalg.norm(uv,axis=1,keepdims=True))
            y,x=np.nonzero(disk)
            np.testing.assert_allclose((uv+1)*n*.5,np.column_stack([x,y])+.5,atol=3e-5)

    def test_opposite_rack_stays_in_focus_and_near_lip_moves(self):
        # The shelf carries a two-colour gradient at the focus distance.
        # A narrow green lug 10 cm in front of the centre blocks only the
        # middle view. The other eight should agree on the distant detail.
        scene=rtcore_scene.EmbreeScene()
        def plane(r,z):
            return [[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z]]
        points=np.float32(plane(2,2.006)+plane(.042,.106))
        tri=np.int32([[0,1,2],[0,2,3],[4,5,6],[4,6,7]])
        mesh=TriangleMesh(scene,points,tri)
        self.assertIsNotNone(mesh)
        light=np.float32([[0,0,0],[1,0,0],[1,0,1],[0,0,1]]+[[0,1,0]]*4)
        window=dict(outward=[0,0,-1],up=[0,1,0],center=[0,0,0],radius=.2)
        layout=dict(focus=2,concentration=3.25,resolution=32,spacing=.68)
        field=pane(window,layout,scene,tri,light)
        self.assertTrue(np.all(field[:2,:2]==0))
        self.assertTrue(np.all(field[47:49,47:49,1]==1))
        ref=field[12:20,12:20]
        self.assertGreater(ref[-1,-1,0],ref[0,0,0])
        self.assertGreater(ref[-1,-1,2],ref[0,0,2])
        for j in [0,32,64]:
            for i in [0,32,64]:
                if (i,j)!=(32,32):
                    np.testing.assert_allclose(field[j+12:j+20,i+12:i+20],ref,atol=1e-6)
