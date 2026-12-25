"""Numerical regressions for the offline cabin solver. Run with the asset venv."""
import unittest
import numpy as np
from radiance import illuminate
from radiance.motion import Motion, State, encode, powered, transform
from radiance.charts import Islands, layout, patch_planes, planar
from radiance.pages import filter_samples


class PatchPlanes(unittest.TestCase):
    def test_large_flat_panel_has_one_geometric_normal_across_smooth_bevels(self):
        p=np.array([[0,0,.7],[.95,0,.7],[.95,.3,.7],[0,.3,.7]],np.float32)
        f=np.array([[0,1,2],[2,3,0]],np.int32)
        normals=np.array([[.012,0,.999928],[0,0,1],[0,0,1],[-.011,0,.99994]],np.float32)
        # Old sampling from the first shaded normal misses by 11.4 mm.
        flat,_,_,_=planar(p,normals,f)
        self.assertEqual(len(flat),2)
        n,z,valid=patch_planes(p,f,np.array([0,0]))
        self.assertTrue(valid[0])
        np.testing.assert_allclose(n,[[0.,0.,1.]])
        np.testing.assert_allclose(z,[.7])

    def test_curled_page_cannot_be_unwrapped_as_one_flat_surface(self):
        x=np.linspace(-.12,.12,33)
        p=np.array([[u,v,.3+.004*(u/.12)**2] for u in x for v in [-.14,.14]],np.float32)
        n=np.array([[-2*.004*u/.12**2,0,1] for u,_,_ in p],np.float32)
        n/=np.linalg.norm(n,axis=1)[:,None]
        f=np.array([face for i in range(0,len(p)-2,2)
                    for face in ([i,i+2,i+1],[i+1,i+2,i+3])],np.int32)
        flat,groups,_,_=planar(p,n,f)
        self.assertEqual(len(flat),len(f))
        self.assertEqual(len(np.unique(groups)),1)
        _,_,valid=patch_planes(p,f,np.zeros(len(f),np.int32))
        self.assertFalse(valid[0])


class Transport(unittest.TestCase):
    def setUp(self):
        # The first two probes are on either side of an opaque baffle.
        # The last pair sit on the light axis, facing opposite directions.
        self.p=np.array([[-.45,0,0],[.45,0,0],[0,0,0],[0,0,0],
                         [-1,-1,.32],[-.13,-1,.32],[-.13,1,.32],[-1,1,.32]],np.float32)
        self.n=np.zeros_like(self.p)
        self.n[:,2]=1
        self.n[3,2]=-1
        self.f=np.array([[4,5,6],[4,6,7]],np.int32)
        self.black=np.zeros_like(self.p)
        self.lamps=[dict(at=[0,0,1],u=[.06,0,0],v=[0,-.06,0],rgb=[1.,.5,0],power=1.)]

    def trace(self,**kw):
        return illuminate(self.p,self.n,self.f,self.black,self.lamps,isolated=True,**kw)

    def test_diffuser_direction_power_occlusion(self):
        light,access=self.trace()
        # Irradiance/pi on axis, with less than 1% falloff across the aperture.
        np.testing.assert_allclose(light[2],[1/np.pi,.5/np.pi,0],rtol=.01)
        self.assertTrue(.20<light[1,0]<.25)
        self.assertFalse(light[[0,3]].any())
        self.assertLess(access[0],access[1])
        self.lamps[0]['v']=[0,.06,0]
        self.assertFalse(self.trace()[0].any())

    def test_long_diffuser_near_the_lip_and_across_the_horizon(self):
        # Independent quadrature on the emitting sheet, including a
        # receiver which sees only the end beyond its tangent plane.
        self.p[4:,2]=2.
        self.lamps=[dict(at=[0,0,.018],u=[.36,0,0],v=[0,-.035,0],rgb=[1.,1.,1.],power=.031)]
        self.p[:4]=[[0,0,0],[.31,-.026,0],[0,0,0],[.11,.029,0]]
        self.n[2]=[1,0,0]
        self.n[3]=[.8,0,-.6]
        x=np.linspace(-.36,.36,1800,endpoint=False)+.0002
        y=np.linspace(-.035,.035,160,endpoint=False)+.035/160
        u,v=np.meshgrid(x,y)
        result=self.trace()[0]
        for i in range(4):
            b=self.n[i]
            # The solver lifts the sample 0.29 mm off its own triangle.
            p=self.p[i]+b*.00029
            a=.018-p[2]
            rx,ry=u-p[0],v-p[1]
            lobe=np.maximum(0,b[0]*rx+b[1]*ry+b[2]*a)
            expected=.031*np.mean(lobe*a/(rx*rx+ry*ry+a*a)**2)/np.pi
            np.testing.assert_allclose(result[i],expected,rtol=.0012)

    def test_shadow_on_a_wide_diffuser_has_a_penumbra(self):
        self.lamps=[dict(at=[0,0,.3],u=[.25,0,0],v=[0,-.082,0],rgb=[1.,1.,1.],power=.13)]
        self.p[:3]=[[-.24,0,0],[0,0,0],[.24,0,0]]
        self.p[4:]=[[-1,-1,.15],[0,-1,.15],[0,1,.15],[-1,1,.15]]
        field=self.trace()[0][:3,0]
        self.p[4:,2]=2.
        clear=self.trace()[0][:3,0]
        visible=field/clear
        self.assertTrue(visible[0]<.1 and visible[2]>.9)
        self.assertAlmostEqual(visible[1],.5,places=4)

    def test_independent_lights_do_not_pick_up_environment(self):
        self.lamps.clear()
        dark,access=self.trace()
        self.assertFalse(dark.any())
        self.assertTrue(access.any())
        ambient,_=illuminate(self.p,self.n,self.f,self.black,[])
        self.assertGreater(ambient[2,0],0)
        np.testing.assert_equal(powered(ambient,dark),0)
        np.testing.assert_equal(powered(ambient,ambient),255)

    def test_material_bounce_and_partial_recomputation(self):
        ground,access=self.trace()
        self.black[4:]=[.77,0,0]
        field,_=self.trace()
        self.assertGreater(field[0,0],ground[0,0]+.01)
        self.assertEqual(field[0,1],ground[0,1])
        self.assertTrue(np.isfinite(field).all())
        mask=np.arange(len(field))==0
        new,_=self.trace(initial=ground,subset=mask)
        np.testing.assert_array_equal(new[~mask],ground[~mask])
        np.testing.assert_allclose(new[0],field[0])
        self.assertTrue(np.all((access>=0)&(access<=1)))
        with self.assertRaises(ValueError):
            self.trace(subset=mask)

    def test_encoded_range(self):
        np.testing.assert_equal(encode(np.array([-2,0,.25,1,4,10])),[0,0,64,128,255,255])


class MovingCharts(unittest.TestCase):
    def setUp(self):
        self.part=dict(first=0,n=4,axis=[0,1,0],pivot=[1.,0,0],angle=np.pi/2,
                       shift=[-.03,0,0],inside=False,cover=1)
        points=np.array([[1.,0,0],[1.,.2,0],[1.,.2,.4],[1.,0,.4]],np.float32)
        positions=np.concatenate([points,points+[.17,0,0],points+[.17,.199,0]])
        self.motion=Motion(State(positions,None,None,None),[self.part])
        self.charts=Islands(size=np.tile([.2,.4],(3,1)),min_xy=np.zeros((3,2)),
            axes=np.tile([[0.,1,0],[0,0,1]],(3,1,1)),idx=np.arange(3).repeat(4),
            vertex=np.arange(12),face=np.arange(6),face_id=np.arange(3).repeat(2),
            xy=np.tile(points[:,1:],(3,1)),normal=np.tile([1.,0,0],(3,1)),
            origin=positions[::4],area=np.array([.08,.08,.89]))

    def test_ownership_and_rigid_steps(self):
        fixed,pair=self.motion.partition(self.charts)
        self.assertEqual(len(fixed),1)
        self.assertEqual(len(pair),2)
        np.testing.assert_equal(self.motion.owner,[0]*4+[1]*4+[0]*4)
        w,h,frame,rect,uv,pad=layout(pair,width=512,max_height=512)
        opened,insert=self.motion.directions(frame)
        self.assertFalse(insert.any())
        np.testing.assert_allclose(opened[0,0],[.97,0,0],atol=1.e-6)
        np.testing.assert_allclose(opened[0,3],[0.,0,-1],atol=1.e-6)
        np.testing.assert_allclose(opened[1],frame[1])
        for i in range(2):
            x,y=rect[i,:2]
            px=uv[4*i:4*i+4]*[w,h]-[x+.5,y+.5]
            points=opened[i,0]+px@opened[i,1:3]
            expected=self.motion.closed.p[4*i:4*i+4]
            if i==0:
                expected=transform(self.part,expected,True)
            np.testing.assert_allclose(points,expected,atol=2.e-6)

    def test_filtering_does_not_bleed_across_islands(self):
        w,h,frame,rect,uv,pad=layout(self.charts,width=512,max_height=512)
        result=np.zeros((h,w,3),np.float32)
        x,y,dx,dy=rect[1]
        result[y:y+dy,x:x+dx,0]=4
        page=filter_samples(result,rect,frame,pad)
        for i,(x,y,dx,dy) in enumerate(rect):
            patch=page[y-pad:y+dy+pad,x-pad:x+dx+pad]
            np.testing.assert_equal(patch,255 if i==1 else 0)


if __name__=='__main__':
    unittest.main()
