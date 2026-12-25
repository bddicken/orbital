"""Irradiance delivered to real reflector surfaces through the individual bores."""
import numpy as np
from scipy.sparse import csr_matrix,vstack
from time import perf_counter


def directions(pane,side):
    # Lambert azimuthal equal-area map. The edge of the unit disc is
    # grazing incidence, where the window barrel is already opaque.
    z=np.array(pane['outward'],np.float32)
    up=np.array(pane['up'],np.float32)
    x,y=np.meshgrid(*([np.linspace(-1,1,side,dtype=np.float32)]*2))
    d=1-x*x-y*y
    tangent=x[...,None]*np.cross(z,up)+y[...,None]*up
    return (d[...,None]*z+tangent*np.sqrt(1+np.maximum(-1,d))[...,None]).reshape(-1,3)


def sunlit(scene,pane,p,n,side):
    normal=np.array(pane['outward'],np.float32)
    up=np.array(pane['up'],np.float32)
    right=np.cross(normal,up)
    center=np.array(pane['center'],np.float32)
    height=pane['height']*.5
    bottom,top=pane['bottom']*.5,pane['top']*.5
    q=p+n*.000414
    local=q-center
    x,y,z=local@right,local@up,-(local@normal)
    valid=(z>0)&(z<8)
    sizes=[0]
    found=[]
    light=[]
    for direction in directions(pane,side):
        altitude=direction@normal
        if altitude>.001:
            t=z/altitude
            h=y+t*(direction@up)
            w=x+t*(direction@right)
            if pane['round']:
                mask=(w*w+h*h)<height*height
            else:
                breadth=bottom+(top-bottom)*(.5+.5/height*h)
                mask=(abs(w)<breadth)&(abs(h)<height)
            ids=np.flatnonzero(valid&mask)
            ids=ids[(n[ids]@direction)>.003]
            if len(ids):
                rays=np.broadcast_to(direction,(len(ids),3)).copy()
                distances=scene.run(q[ids],rays,query='DISTANCE')
                ids=ids[distances>t[ids]-.000125]
                if len(ids):
                    found.append(ids)
                    light.append(n[ids]@direction)
                    sizes.append(sizes[-1]+len(ids))
                    continue
        sizes.append(sizes[-1])
    shape=(side**2,len(p))
    if not found:return csr_matrix(shape,dtype=np.float32)
    return csr_matrix((np.concatenate(light),np.concatenate(found),sizes),shape=shape)


def irradiate(scene,bounce,panes,side):
    start=perf_counter()
    sky=[sunlit(scene,pane,bounce.center,bounce.normal,side) for pane in panes]
    field=vstack(sky,format='csr').T.tocsr()
    print('  directions',field.shape[1],'sun paths',field.nnz,
          round(perf_counter()-start,2),'s',flush=True)
    return field
