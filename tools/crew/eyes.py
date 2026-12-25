"""Fit a continuous corneal cap to the animated lids and orbital sockets."""
import numpy as np
from mesh import loft,merge

# The eye joints in this fitted mesh sit slightly above the lid aperture.
# Aim the optical axis into its centre, before applying the gaze rotation.
tilt=.097
radius=.0158
limbus=.00616


def surface(xy):
    """Convex anterior surface. The bulge blends into the sclera at its rim."""
    q=(xy/limbus)**2
    return .00112*np.maximum(0,1-q)**1.29


def eyeballs(model,rig):
    count=52
    phase=np.arange(count)[None,:]*(2*np.pi/count)
    # Make a pole shared in space. Spacing increases beyond the canthus.
    angles=np.concatenate((np.linspace(0,.441,17),np.linspace(.515,2.06,16)))[:,None]
    radial=np.sin(angles)*radius
    depth=np.cos(angles)*radius+surface(radial)
    unit=np.stack(np.broadcast_arrays(radial*np.cos(phase),radial*np.sin(phase),depth),axis=-1)

    def one(side,sign):
        anchor=model.heads['eye.'+side]
        # Use the same size adjustment as the surrounding lid geometry.
        scale=np.clip(abs(anchor[0])/.03049,.935,1.046)
        rotation=np.array([[1.,0,0],[0,np.cos(tilt),np.sin(tilt)],[0,-np.sin(tilt),np.cos(tilt)]])
        position=(unit@rotation)*scale+anchor
        weights=rig.rigid('eye'+side,unit.shape[0]*count)
        m=loft(position,weights)
        # Fallback mapping of the two islands for unlit asset viewers.
        center=[.292,.709] if sign>0 else [.708,.298]
        m.uv=unit.reshape((-1,3))[m.faces,:2]*[18.3,-18.3]+center
        local=unit.reshape((-1,3))*1000
        return m,np.column_stack((local,np.full(len(local),sign)))

    left,a=one('L',1)
    right,b=one('R',-1)
    return merge(left,right),np.vstack((a,b))

def eyelashes(model,rig):
    """Grow short tapered strands along the two moving eyelid margins."""
    from scipy.interpolate import CubicSpline
    from mesh import Mesh
    rng=np.random.default_rng(227)
    source=model.fit('eyelashes/eyelashes01')
    side=source.masked(source.points[source.faces].mean(axis=1)[:,0]>0)
    # Vertices in the inner and outer rows on the fitted CC0 cage.
    strips=[([20,19,18,1,0,2,3,4,5,6],[31,32,33,52,53,49,48,47,46,45]),
            ([17,16,15,14,13,12,11,10,9],[34,35,36,37,38,39,40,41,42])]
    which=max(side.shapes,key=lambda k:np.linalg.norm(side.shapes[k]))
    closed=side.shapes[which]
    parts=[]
    for sign in (1,-1):
        for lid,(inner,outer) in enumerate(strips):
            groups=24 if lid==0 else 18
            lengths=rng.integers(2,6 if not lid else 4,groups)
            n=int(lengths.sum())
            centers=np.repeat((np.arange(groups)+rng.uniform(.1,.9,groups))/groups,lengths)
            t=np.clip(centers+rng.normal(0,.013,n),.012,.981)
            band=.42+.58*np.maximum(0,np.sin(np.pi*t))**.48
            length=band*rng.uniform(.00314,.00577,n)*(.64 if lid else 1.)
            # Nearby fibres part at the root and point towards a shared tip.
            fan=-.405+t*1.17+np.repeat(rng.normal(0,.064,groups),lengths)
            fan+=(centers-t)*2.81+rng.normal(0,.053,n)
            curl=rng.uniform(.45,.9,n)
            params=np.linspace(0,1,len(inner))
            reach=rng.uniform(.46,.71,(n,1))
            curve=np.linspace(0,1,5)[None,:]
            def trace(blink):
                pos=side.points+blink*closed
                # Interpolate the two rows before varying the root depth.
                anchor=CubicSpline(params,pos[inner])(t)*(1-reach)+CubicSpline(params,pos[outer])(t)*reach
                tilt=(-.58-.35*curve if lid else -.28+curl[:,None]*curve-.74*blink)
                delta=np.stack((np.sin(fan[:,None])*np.cos(tilt),np.broadcast_to(np.sin(tilt),(n,5)),
                                np.cos(fan[:,None])*np.cos(tilt)),axis=2)
                path=anchor[:,None]+(curve*length[:,None])[:,:,None]*delta
                return path*[sign,1,1]
            parts.append((trace(0),trace(1),sign))
    def strands(paths):
        # Three-sided cross-sections give a visible profile from below.
        tangent=np.gradient(paths,axis=1)
        side=np.cross(tangent,[0,1,0])
        side/=np.linalg.norm(side,axis=2,keepdims=True)
        up=np.cross(tangent,side)
        up/=np.linalg.norm(up,axis=2,keepdims=True)
        angle=np.arange(3)[None,None,:,None]*(np.pi*2/3)
        section=side[:,:,None]*np.cos(angle)-up[:,:,None]*np.sin(angle)
        return (paths[:,:,None]+width*section).reshape(-1,3)
    track=np.vstack([item[0] for item in parts])
    m=len(track)
    width=rng.uniform(.000048,.000087,(m,1,1,1))*(1-.84*np.linspace(0,1,5)[None,:,None,None]**1.6)
    p=strands(track)
    u,v,w=np.meshgrid(np.arange(m),np.arange(4),np.arange(3),indexing='ij')
    a=u*15+v*3+w
    b=u*15+v*3+(w+1)%3
    faces=np.stack((a,a+3,b+3,b),axis=-1).reshape(-1,4)
    result=Mesh(p,faces,np.zeros((len(faces),4,2)),rig.rigid('head',len(p)))
    for shape in side.shapes:
        sign=1 if shape==which else -1
        closed=np.vstack([end if s==sign else start for start,end,s in parts])
        result.shapes[shape]=strands(closed)-p
    tone=np.repeat(rng.uniform(.72,1.56,m),15)[:,None]*[.046,.023,.012]
    return result,dict(color=tone,rough=.653,two=True)

