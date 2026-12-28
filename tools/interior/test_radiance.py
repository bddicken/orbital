"""Numerical regressions for the offline cabin solver. Run with the asset venv."""
import unittest
import numpy as np
from radiance import illuminate
from radiance.motion import Motion, State, encode, powered, resting_faces, slide_sources, transform
from radiance.charts import Islands, layout, patch_planes, planar
from radiance.pages import filter_samples
from radiance.spherical import Shell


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


class CurvedLining(unittest.TestCase):
    def setUp(self):
        # Six sections of a sphere, deliberately offset from the room
        # origin. Keep a small fastener off the analytic surface.
        self.center = np.float32([0,0,-5.66])
        p,n,f = [],[],[]
        for side in range(6):
            axis = side//2
            for y in range(9):
                for x in range(9):
                    d = np.zeros(3)
                    d[axis] = 1 if side%2==0 else -1
                    d[(axis+1)%3],d[(axis+2)%3] = .06*(x-4),.06*(y-4)
                    d /= np.linalg.norm(d)
                    p.append(self.center+d)
                    n.append(-d)
                    if x and y:
                        i = len(p)-1
                        f.extend(((i-10,i-9,i),(i-10,i,i-1)))
        p.extend(self.center+np.float32([[.01,0,.995],[-.01,0,.995],[0,.01,.995]]))
        n.extend([[0,0,-1]]*3)
        f.append([len(p)-3,len(p)-2,len(p)-1])
        self.p,self.n,self.f = np.float32(p),np.float32(n),np.int32(f)
        self.shell = Shell(self.p,self.n,self.f,self.center,1.)

    def test_projected_wall_samples_stay_on_the_receiver_and_in_their_own_panel(self):
        st = np.zeros((len(self.p),2),np.float32)
        def trace(fields,cells,w,h):
            delta = fields[:,0]-self.center
            distance = np.linalg.norm(delta,axis=1)
            self.assertTrue(np.all((distance<=1.000001)&(distance>.998)))
            self.assertLess(distance.min(),.9998)
            np.testing.assert_allclose(fields[:,3],-delta/distance[:,None],atol=1e-6)
            values = np.zeros((h,w,3),np.float32)
            values[cells[:,1],cells[:,0]] = fields[:,3]
            return values
        values,rect,steps = self.shell.sample(self.p,st,768,3,trace)
        self.assertFalse(self.shell.faces[-1])
        np.testing.assert_equal(st[-3:],0)
        for i,(x,y,w,h) in enumerate(rect):
            section = slice(81*i,81*(i+1))
            s,t = st[section].astype(int).T
            self.assertTrue(np.all((s>=x)&(s<x+w)&(t>=y)&(t<y+h)))
            np.testing.assert_allclose(values[t,s],self.n[section],atol=.015)
        self.assertTrue(np.all(np.linalg.norm(steps[:,1:3],axis=2)>0))

    def test_appending_panels_preserves_texel_centers_on_both_parts_of_the_atlas(self):
        st = np.zeros((len(self.p),2),np.float32)
        width,offset = 768,576
        _,_,rows = self.shell.chart(self.p,st,width,3)
        # Fasteners already occupy normalized coordinates on the
        # preceding page. The curved panels are still in local pixels.
        st[-3:] = [[.25,.125],[.5,.625],[.875,.75]]
        expected = st.astype(np.float64)
        expected[:-3,1] += offset
        expected[-3:] *= [width,offset]
        self.shell.place(st,width,offset,offset+rows)
        np.testing.assert_allclose(st*[width,offset+rows],expected,rtol=0,atol=.00005)

    def test_a_missing_cube_face_cannot_be_silently_mapped_to_another(self):
        first = self.f[self.f[:,0]>=81]
        shell = Shell(self.p,self.n,first,self.center,1.)
        with self.assertRaisesRegex(ValueError,'Missing panel'):
            shell.chart(self.p,np.zeros((len(self.p),2)),768,3)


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

    def test_closed_diffuse_field_does_not_receive_the_short_solve_boost(self):
        # Every vertex of this inward-facing octahedron sees the same
        # point light. Its successive reflections form a geometric series
        # in each colour, regardless of which wall a sample reaches.
        p=np.vstack((np.eye(3),-np.eye(3))).astype(np.float32)
        f=np.int32([[i,j,k] for i in (0,3) for j in (1,4) for k in (2,5)])
        lamps=[dict(at=[0.,0.,0.],rgb=[1.,1.,1.],power=.14)]
        rho=np.full_like(p,[.32,.54,.7])
        def trace(color):
            return illuminate(p,-p,f,color,lamps,isolated=True,enclosed=True)[0]
        direct=trace(np.zeros_like(p))
        self.assertGreater(direct.min(),.01)
        np.testing.assert_allclose(trace(rho),direct*(1-rho**7)/(1-rho),rtol=2.e-5)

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

    def test_temporary_hatch_lights_once_and_does_not_occlude_the_walking_view(self):
        parts=[self.part,dict(first=4,n=4,transit=True)]
        faces=np.array([[0,1,2],[1,2,3],[4,5,6],[6,7,4],[8,9,10],[10,11,8]],np.int32)
        np.testing.assert_equal(resting_faces(faces,parts),faces[[0,1,4,5]])
        motion=Motion(self.motion.closed,parts)
        fixed,pair=motion.partition(self.charts)
        np.testing.assert_equal(motion.part,[1]*4+[-1]*4+[0]*4)
        np.testing.assert_equal(motion.owner,0)
        self.assertEqual(len(fixed),2)
        self.assertEqual(len(pair),1)

    def test_carriage_light_changes_only_the_extended_solve(self):
        cove=dict(at=[0.,1.,0.],u=[.42,0.,0.])
        lamp=dict(at=[.11,.22,-.13],u=[.073,0.,0.],
                  slide=dict(name='Clean bench',shift=[-.333,0.,0.]))
        fixed,moving=slide_sources([cove,lamp])
        np.testing.assert_allclose(fixed['at'],[0.,1.,0.])
        np.testing.assert_allclose(moving['at'],[-.223,.22,-.13])
        np.testing.assert_allclose(moving['u'],lamp['u'])
        np.testing.assert_allclose(lamp['at'],[.11,.22,-.13])
        np.testing.assert_allclose(slide_sources([lamp])[0]['at'],moving['at'])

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

    def test_rotary_shade_includes_the_receiver_on_the_far_side_of_its_pivot(self):
        p=np.array([[1.,0,0],[1.,.2,0],[1.,.2,.4],[1.,0,.4],
                    [1.1,-.17,-.32],[1.11,-.12,.25],[1.1,.55,0],[-1.1,0,0]],np.float32)
        rotor=dict(self.part,axis=[1,0,0],shift=[0,0,0])
        plate=Motion(State(p,None,None,None),[rotor])
        np.testing.assert_equal(plate.owner,[0,0,0,0,1,1,0,0])
        lid=Motion(State(p,None,None,None),[self.part])
        np.testing.assert_equal(lid.owner,[0,0,0,0,0,0,0,0])

    def test_lifted_cover_can_shade_a_wider_backing_across_the_full_arc(self):
        p=self.motion.closed.p.copy()
        p[4:8,1]=[-.09,.26,.26,-.09]
        n=np.tile([1.,0.,0.],(len(p),1))
        base=State(p,n,np.zeros_like(n),None)
        cover=dict(self.part,receivers=[[1.1,-.1,-.01],[1.2,.27,.41]],poses=16)
        motion=Motion(base,[cover])
        self.assertEqual(motion.poses,16)
        np.testing.assert_equal(motion.owner,[0]*4+[1]*4+[1,0,0,1])
        _,paired=motion.partition(self.charts)
        motion.opened=State(*motion.geometry(base),np.ones_like(n),None)
        mid=motion.intermediate(.5)
        # Half way through a 90 degree swing, preserve the radius from
        # the moving pivot. A linear blend of the endpoints cuts inside.
        d=np.sqrt(.5)
        np.testing.assert_allclose(mid.p[3],[.985+.4*d,0,.4*d],atol=1.e-6)
        np.testing.assert_allclose(mid.n[3],[d,0,-d],atol=1.e-6)
        np.testing.assert_equal(mid.light,.5)
        np.testing.assert_equal(mid.p[4:],p[4:])
        _,_,frames,_,_,_=layout(paired,width=256,max_height=768)
        moved,_=motion.directions(frames,.5)
        np.testing.assert_allclose(moved[0,0],mid.p[0],atol=1.e-6)
        np.testing.assert_allclose(moved[0,3],mid.n[0],atol=1.e-6)
        np.testing.assert_equal(moved[1],frames[1])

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
