"""Follow a fitted volume with oriented, tapered hair in real world units.

The scalp mesh is the undercoat and doubles as the distant model. A local
structure tensor gives the undirected grain in texture space. Project it
onto each triangle so there is no discontinuity across the UV seams when
integrating the flow, or when illuminating the fibres at glancing angles.
"""
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
from mesh import Mesh
from export import triangles
from fetch import DATA


def unit(v):
    return v/np.linalg.norm(v,axis=-1,keepdims=True).clip(1.e-11)


def dot(a,b):
    return np.sum(a*b,axis=-1,keepdims=True)


def smooth(a):
    x=np.clip(a,0,1)
    return x*x*(3-2*x)


def texture_flow(image,faces,texture):
    # The high frequency luminance gradient is preferentially *across*
    # a strand. The minor eigenvector lies along the lock.
    source=np.asarray(image.convert('LA'),np.float32)
    mask=source[:,:,1]/255
    y,x=np.gradient(gaussian_filter(source[:,:,0],1.17))
    def mean(k):
        return gaussian_filter(k*mask,6.4)
    a,b=mean(x*x-y*y),mean(2*x*y)
    alpha=gaussian_filter(mask,5.8)
    dv,du=np.gradient(gaussian_filter(mask,10.))
    v,u=(texture.mean(axis=1)*image.width).T[::-1]
    def sample(field):
        return map_coordinates(field,[v,u],order=1)
    uv1,uv2=(texture[:,1:]-texture[:,:1]).transpose(1,0,2)
    p1,p2=(faces[:,1:]-faces[:,:1]).transpose(1,0,2)
    def direction(a,b):
        i,j=a*uv2[:,1]-b*uv2[:,0],b*uv1[:,0]-a*uv1[:,1]
        hand=np.sign(uv1[:,0]*uv2[:,1]-uv1[:,1]*uv2[:,0])
        return unit((p1*i[:,None]+p2*j[:,None])*hand[:,None])
    theta=.5*np.arctan2(sample(b),sample(a))
    flow=direction(-np.sin(theta),np.cos(theta))
    fall=direction(-sample(du),-sample(dv))
    # Store the unoriented field at texel resolution. Averaging tangent
    # vectors directly cancels locks combed in nearly opposite directions.
    # Two times the angle preserves them and provides a mip-safe lookup.
    mag=np.maximum(1.e-4,np.sqrt(a*a+b*b))
    contrast=source[:,:,0]-gaussian_filter(source[:,:,0],4.6)
    power=mag/(mean(x*x+y*y)+.22)
    value=(.61+.39*power)*mask
    packed=np.stack((128-121*value*a/mag,128-121*value*b/mag,169+contrast*3.3),axis=2)
    return flow,fall,alpha,packed


def interpolate(values,w):
    return np.einsum('ijk,ij->ik',values,w)


def orient(flow,reference):
    return np.where(dot(flow,reference)<0,-flow,flow)


class Scalp:
    def __init__(self,model,skin,style):
        self.o=model.heads['head']+[0,.054,.009]
        g=model.fit('hair/'+style).subdivide()
        image=Image.open(DATA/'hair'/style/(style+'_diffuse.png'))
        self.tri=t=triangles(g.faces)
        self.uv=g.uv[:,[0,1,2,0,2,3]].reshape(-1,3,2)
        flow,fall,self.alpha,self.packed=texture_flow(image,g.points[t],self.uv)
        self.pixels=np.asarray(image.convert('RGB'))
        self.image=image
        self.g=g
        q=g.points
        radial=unit(q-self.o)
        # Taper the undercoat into the skin, particularly at the temples.
        scene=rtcore_scene.EmbreeScene()
        geo=TriangleMesh(scene,skin.points.astype('f'),triangles(skin.faces))
        distance=scene.run(q.astype('f'),-radial.astype('f'),query='DISTANCE')[:,None]
        distance=np.where(distance>.039,0,distance)
        opacity=self.sample(self.uv.reshape(-1,2)).reshape(-1,3)
        blend=np.zeros(len(q))
        np.add.at(blend,t,opacity)
        blend=(blend/np.bincount(t.ravel()))[:,None]
        squeeze=np.minimum(distance*.83,.00088+(1.-smooth((blend-.1)/.85))*.0038)
        q-=radial*squeeze
        self.normal=n=g.normals()
        self.fall=fall
        # Resolve the sign using a coarse comb from crown to neck, with
        # a slight lateral sweep above the forehead. The edge takes
        # precedence where the roots meet the skin.
        x,y,z=((q[t].mean(axis=1)-self.o)*1000).T
        fringe=smooth((z-30)/44)*smooth((y+24)/65)
        comb=unit(np.stack((-.42*fringe-.13+.18*np.sin(z*.056),
              -.91+.4*fringe,.056*z/6+.17*fringe),axis=1))
        normal=unit(n[t].sum(axis=1))
        comb=unit(comb-dot(comb,normal)*normal)
        sign=unit(comb+fall*(1-smooth((opacity.mean(axis=1,keepdims=True)-.4)/.55))*.83)
        flow=unit(orient(flow,sign)+.42*comb)
        # Flow is a *line* field. Align the contributions at each vertex
        # with a local guide before averaging their orientations.
        self.tangent=np.zeros_like(n)
        np.add.at(self.tangent,t,np.broadcast_to(comb[:,None,:],(len(t),3,3)))
        self.tangent=unit(self.tangent-n*dot(n,self.tangent))
        self.thickness=(distance-squeeze).clip(.00052,.024)
        self.grain=flow
        self.scene=rtcore_scene.EmbreeScene()
        self.geom=TriangleMesh(self.scene,q.astype('f'),t)
        self.area=np.linalg.norm(np.cross(q[t[:,1]]-q[t[:,0]],q[t[:,2]]-q[t[:,0]]),axis=1)
        self.coverage=blend

    def sample(self,uv):
        return map_coordinates(self.alpha,(uv[:,::-1]*self.image.width).T,order=1)

    def project(self,proposed,tri,weights):
        ray=unit(proposed-self.o).astype('f')
        hit=self.scene.run(np.broadcast_to(self.o,ray.shape).astype('f'),ray,output=1)
        face=hit['primID']
        valid=face>=0
        u,v=hit['u'],hit['v']
        w=np.column_stack((1-u-v,u,v))
        tri=np.where(valid,face,tri)
        w=np.where(valid[:,None],w,weights)
        p=interpolate(self.g.points[self.tri[tri]],w)
        # Across the feathered perimeter the outer points can leave
        # the cap. Continue along its tangent rather than snapping back.
        near=valid[:,None]&(np.linalg.norm(p-proposed,axis=1)[:,None]<.008)
        return np.where(near,p,proposed),tri,w

    def shade(self,skin,color):
        """Soft ambient occlusion of hair on the forehead and ears."""
        q=skin.points
        take=np.where(q[:,1]>self.o[1]-.13)[0]
        p=q[take]
        rng=np.random.default_rng(341)
        base=unit(p-self.o)
        amount=np.zeros(len(p))
        for k in range(21):
            delta=.0022*rng.normal(size=p.shape)
            direction=unit(base+.44*rng.normal(size=p.shape))
            hit=self.scene.run((p+delta-.0012*base).astype('f'),direction.astype('f'),output=1)
            mask=(hit['primID']>=0)&(hit['tfar']<.036)
            u,v=hit['u'][mask],hit['v'][mask]
            uv=interpolate(self.uv[hit['primID'][mask]],np.column_stack((1-u-v,u,v)))
            amount[mask]+=self.sample(uv)
        # Warm falloff, soft enough to interpolate across the skin mesh.
        color[take]*=1-(amount/21.)[:,None]*[.668,.716,.726]

    def coat(self):
        shine=.188+.106*smooth(self.thickness/.014)
        color=np.broadcast_to(.594-.215*(1-self.coverage),(len(self.g.points),3)).copy()
        return dict(fiber=np.column_stack((self.tangent,shine)),color=color)


    def strands(self,rig,random_seed=424):
        """Trace from tip to root. Short groups follow the same flow but
        vary in bend, width and height. Roots terminate inside the coat.
        """
        rng=np.random.default_rng(random_seed)
        count=6350
        rim=2410
        # Sample tips by surface area. Add a separate, denser fringe on
        # the alpha contour so the silhouette also has fine structure.
        candidates=rng.choice(len(self.area),size=220000,p=self.area/self.area.sum())
        w=rng.dirichlet([1.,1.,1.],len(candidates))
        uv=interpolate(self.uv[candidates],w)
        coverage=self.sample(uv)
        body=rng.choice(np.flatnonzero(coverage>.78),count-rim,replace=False)
        tips=rng.choice(np.flatnonzero((coverage>.195)&(coverage<.69)),rim,replace=False)
        pick=np.r_[tips,body]
        is_edge=(np.arange(count)<rim)[:,None]
        tri=candidates[pick]
        w=w[pick]
        ix=self.tri[tri]
        tip=interpolate(self.g.points[ix],w)
        normal=unit(interpolate(self.normal[ix],w))
        depth=interpolate(self.thickness[ix],w)
        fringe=unit(self.fall[tri])
        grain=self.grain[tri]
        axis=unit(orient(grain,fringe)+(.39+1.1*is_edge)*fringe)
        axis=np.where(is_edge,axis,grain)
        axis=unit(axis-.11*rng.normal(size=(count,1))*np.cross(normal,axis))
        axis=unit(axis-dot(axis,normal)*normal)
        def uniform(a=0,b=1):
            return rng.uniform(a,b,(count,1))
        flyaway=uniform()<.032
        length=(.008+np.minimum(depth,.016)*1.58)*uniform(.74,1.61)
        length*=1+.33*flyaway
        lift=(.0014+depth*.115)*uniform(.39,1.16)
        lift*=1+flyaway*uniform(.71,2.63)
        overhang=is_edge*uniform(-.0007,.0042)+flyaway*uniform(.0004,.0019)
        amplitude=uniform(-.077,.077)*length
        phase=uniform(-1.,1.)*np.pi
        turn=uniform(.63,1.3)*np.pi
        steps=6
        path=[]
        field=[]
        p=tip.copy()
        prev=axis
        for j in range(steps):
            t=1-j/(steps-1)
            s=1-t
            if j:
                # Limit the rate of turn across triangle and UV boundaries.
                # A fraction of the previous direction provides inertia.
                next_flow=orient(self.grain[tri],prev)
                prev=unit(.73*prev+.27*next_flow)
                prev=unit(prev-normal*dot(prev,normal))
            lateral=np.cross(normal,prev)
            wave=amplitude*(np.sin(phase+turn*s)-s*np.sin(phase+turn))
            swell=lift*(.91*np.sin(t*1.98)+.21*np.sin(phase+3.*s))
            swell-=(.00078+depth*.073)*s**3
            path.append(p+normal*swell+wave*lateral+overhang*axis*t**2)
            field.append(normal)
            if j<steps-1:
                p,tri,w=self.project(p-prev*length/(steps-1),tri,w)
                normal=unit(interpolate(self.normal[self.tri[tri]],w))
        points=np.stack(path[::-1],axis=1)
        n=np.stack(field[::-1],axis=1)
        # Smooth only interior samples. Keep the taper and rooted endpoints.
        points[:,1:-1]=.21*(points[:,2:]+points[:,:-2])+.58*points[:,1:-1]
        tangents=unit(np.gradient(points,axis=1))
        strand_width=uniform(.000132,.000353)*(1-.396*is_edge)*(1-.17*flyaway)
        curve=np.linspace(0,1,steps)[None,:]
        radius=.5*strand_width*np.sqrt(1.-.989*curve**1.92)
        right=unit(np.cross(tangents,n))
        roll=rng.normal(scale=.418,size=(count,1,1)).clip(-1.05,1.05)
        right=unit(right+roll*np.cross(right,tangents))
        xy=points[:,:,None,:]+right[:,:,None,:]*(radius[:,:,None,None]*np.array([-1.,1.])[None,None,:,None])
        idx=np.arange(count*steps*2,dtype=np.int32).reshape(count,steps,2)
        faces=np.concatenate((idx[:,:-1],idx[:,1:,::-1]),axis=2).reshape(-1,4)
        geometry=Mesh(xy.reshape(-1,3),faces,np.zeros((len(faces),4,2)))
        # Modulate melanin in groups using the undercoat plus a little
        # individual variation. Exposed tips have less optical depth.
        texel=(uv[pick,::-1]*self.image.width).astype(int).clip(0,self.image.width-1)
        rgb=self.pixels[texel[:,0],texel[:,1]]
        tone=.57*rgb+.43*np.array([69.,56.,46.])
        tone*=uniform(.66,1.29)
        silver=uniform()<.0098
        tone=np.where(silver,tone*.55+np.array([94,93,88]),tone)
        linear=((tone+14)/269)**2.4
        ao=(.54+.48*smooth(curve*1.84)+.26*is_edge*curve)*(.71+.55*smooth(lift/.004))
        color=linear[:,None,:]*ao[:,:,None]
        gloss=(.212+.342*smooth(curve*1.24))*uniform(.46,1.22)
        fibre=np.concatenate((tangents,gloss[:,:,None]),axis=2)
        def repeat(value):
            return np.repeat(value.reshape(-1,value.shape[-1]),2,axis=0)
        return rig.bind(geometry,'head'),dict(fiber=repeat(fibre),color=repeat(color),
             rough=.75,two=True,axis=repeat(n))

