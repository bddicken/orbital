"""Diffuse form factors between real vertices and small surface patches."""
from dataclasses import dataclass
from time import perf_counter
import numpy as np
from scipy.sparse import csr_matrix
from radiance.charts import dot,unit


@dataclass
class Bounce:
    gather:csr_matrix
    center:np.ndarray
    normal:np.ndarray
    vertices:np.ndarray


def directions(samples):
    # Cosine-weighted quadrature about each surface normal.
    k=np.arange(samples,dtype=np.float32)
    r=np.sqrt((k+.5)/samples)
    phi=k*2.39996323+.1873
    return np.stack([r*np.cos(phi),r*np.sin(phi),np.sqrt(1-r*r)],axis=1)


def intersections(scene,p,n,pattern):
    up=np.zeros_like(p)
    up[np.arange(len(n)),np.where(abs(n[:,2])<.83,2,1)]=1
    x=unit(np.cross(up,n))
    frame=np.stack([x,np.cross(n,x),n],axis=1)
    d=(pattern@frame).reshape(-1,3)
    origin=np.repeat(p+.00029*n,len(pattern),axis=0)
    hit=scene.run(origin,d,output=1)
    keep=(hit['primID']>=0)&(hit['tfar']>.00024)&(hit['tfar']<7.5)
    i=np.flatnonzero(keep)
    q=origin[i]+d[i]*hit['tfar'][i,None]
    normal=unit(hit['Ng'][i])
    normal[dot(normal,d[i])>0]*=-1
    return i,hit['primID'][i],q,normal


def gather(scene,p,n,f,rho,vertices,cell=.046,samples=72):
    start=perf_counter()
    # Average the material over each triangle. Fine printed markings
    # already lie on their own backing and stay out of the caster mesh.
    reflectance=np.mean((rho@np.array([.213,.715,.072],np.float32))[f],axis=1)
    pattern=directions(samples)
    size=np.ceil((p.max(axis=0)-p.min(axis=0))/cell+2).astype(int)
    offset=p.min(axis=0).astype(np.float32)
    scale=np.array([6,6*size[0],6*size[0]*size[1]],np.int32)
    extent=int(np.prod(size)*6)
    if extent>=200000000:
        raise ValueError('Surface grid is too large')
    ids=np.full(extent,-1,np.int32)
    rows,cols,values,centers,normals=[],[],[],[],[]
    used=0
    for first in range(0,len(vertices),3584):
        at=vertices[first:first+3584]
        i,hit,q,m=intersections(scene,p[at],n[at],pattern)
        # A reflection on the other side of a thin panel must be a
        # separate patch. Use the dominant signed normal as a sixth face.
        major=np.argmax(np.abs(m),axis=1).astype(np.int32)
        side=major*2+(m[np.arange(len(m)),major]<0)
        labels=((q-offset)/cell).astype(np.int32)@scale+side
        candidates=np.flatnonzero(ids[labels]<0)
        new,index=np.unique(labels[candidates],return_index=True)
        representatives=candidates[index]
        ids[new]=np.arange(len(new),dtype=np.int32)+used
        used+=len(new)
        centers.append(q[representatives])
        normals.append(m[representatives])
        rows.append((first+i//samples).astype(np.int32))
        cols.append(ids[labels])
        values.append(reflectance[hit]/samples)
    matrix=csr_matrix((np.concatenate(values),(np.concatenate(rows),np.concatenate(cols))),
                      shape=(len(vertices),used))
    matrix.eliminate_zeros()
    print('  receivers',len(vertices),'reflectors',used,'links',matrix.nnz,
          round(perf_counter()-start,2),'s',flush=True)
    return Bounce(matrix,np.concatenate(centers),np.concatenate(normals),vertices)
