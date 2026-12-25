"""Find, unwrap and pack the planar parts of a cabin for irradiance sampling."""
from dataclasses import dataclass
from math import ceil
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def dot(a,b):
    return np.sum(a*b,axis=-1)


def length(v):
    return np.sqrt(dot(v,v))


def unit(v):
    return v / np.maximum(length(v)[...,None],1.e-12)


def planar(p,n,f):
    a,b,c = (p[f[:,k]] for k in range(3))
    cross = np.cross(b-a,c-a)
    area = .5*length(cross)
    normal = cross/np.maximum(2*area[:,None],1.e-12)
    valid = area>1.e-11
    for j in range(3):
        valid &= dot(n[f[:,j]],normal)>.9998
    # Welded vertices connect coplanar triangles. A sharp edge has
    # separate normals already, so label seams survive the unwrap.
    flat = np.flatnonzero(valid)
    v = f[flat]
    graph = coo_matrix((np.ones(2*len(v),np.int8),(v[:,:2].ravel(),v[:,1:].ravel())),
                       shape=(len(p),len(p))).tocsr()
    count,component = connected_components(graph,directed=False)
    groups = component[v[:,0]]
    areas = np.bincount(groups,area[flat],minlength=count)
    return flat,component,areas,area


def seen(scene,p,n,f,candidates,detail):
    """Trace from the part to a set of eye positions in the aisle.

    Probe the triangles themselves. The centre of a concave ring or a
    through-hole would otherwise be a very poor estimate of visibility.
    """
    indices = f[candidates]
    corners = p[indices]
    normal = n[indices[:,0]]
    result = np.zeros(len(indices),np.bool_)
    # A large sheet may be covered in the middle but visible at an edge.
    probes = [[1/3]*3,[.813,.074,.113],[.094,.812,.094],[.073,.135,.792]]
    for j,weights in enumerate(probes):
        index = np.flatnonzero(~result)
        if j:
            index = index[detail[index]]
        if not len(index):
            break
        a = np.array(weights,dtype=np.float32)
        points = np.sum(corners[index]*a[None,:,None],axis=1)+normal[index]*.00042
        for u,v,w in [(0,0,0),(.29,.21,.26),(-.23,-.24,-.35),(.12,-.26,1.47),
                      (-.27,.14,-1.28),(.3,.32,-.76),(-.35,-.25,.85)]:
            dest = np.empty_like(points)
            dest[:,0],dest[:,1] = u,v
            dest[:,2] = points[:,2]+w
            rays = dest-points
            sel = np.flatnonzero((dot(rays,normal[index])>.00025)&~result[index])
            if not len(sel):
                continue
            dist = scene.run(points[sel],rays[sel],query='DISTANCE')
            result[index[sel[dist>.9999]]] = True
    return result


@dataclass
class Islands:
    size: np.ndarray
    min_xy: np.ndarray
    axes: np.ndarray
    # References into the original mesh. The mesh and its collision
    # surface retain their original positions and triangle order.
    idx: np.ndarray
    vertex: np.ndarray
    face: np.ndarray
    face_id: np.ndarray
    xy: np.ndarray
    normal: np.ndarray
    origin: np.ndarray
    area: np.ndarray

    def __len__(self):
        return len(self.size)

    def subset(self,chosen):
        vertices = chosen[self.idx]
        faces = chosen[self.face_id]
        remap = np.cumsum(chosen,dtype=np.int32)-1
        return Islands(self.size[chosen],self.min_xy[chosen],self.axes[chosen],
                       remap[self.idx[vertices]],self.vertex[vertices],self.face[faces],
                       remap[self.face_id[faces]],self.xy[vertices],self.normal[chosen],
                       self.origin[chosen],self.area[chosen])


def patch_planes(p,triangles,labels):
    """One physical tangent plane per connected patch, in room metres.

    A lit vertex normal can be tilted towards an adjacent bevel. Using
    just that normal as a sampling plane can put the opposite corner
    behind the surface. Accumulate geometric normals by area and check
    the *whole* sheet for sag, even when every local triangle looks flat.
    """
    count=int(labels.max())+1 if len(labels) else 0
    a,b,c=(p[triangles[:,i]].astype(np.float64) for i in range(3))
    axis=np.zeros((count,3),np.float64)
    np.add.at(axis,labels,np.cross(b-a,c-a))
    normal=unit(axis)
    offsets=np.stack([dot(normal[labels],v) for v in (a,b,c)],axis=1)
    high=np.full(count,-np.inf)
    low=-high.copy()
    np.maximum.at(high,labels,offsets.max(axis=1))
    np.minimum.at(low,labels,offsets.min(axis=1))
    # pages.cpp offsets samples 0.29 mm towards the aisle. A further
    # 0.09 mm safety margin avoids shadowing by the receiver itself.
    safe=(high-low<=.0004)&(length(normal)>.999)
    return normal,(high+low)*.5,safe


def islands(scene,p,n,f,eligible,views=()):
    flat,component,areas,area = planar(p,n,f)
    candidates = flat[(areas[component[f[flat,0]]]>.00072)&eligible[f[flat,0]]]
    visible = seen(scene,p,n,f,candidates,area[candidates]>.00032)
    # A drawer or frame occluded in the parked pose can be in full
    # view once the hardware moves. Keep the atlas in its rest frame.
    for other,x,y,active in views:
        visit = (~visible)&active[f[candidates,0]]
        ids = candidates[visit]
        visible[visit] = seen(other,x,y,f,ids,area[ids]>.00032)
    chosen = np.unique(component[f[candidates[visible],0]])
    remap = np.full(len(areas),-1,np.int32)
    remap[chosen] = np.arange(len(chosen))
    face = flat[remap[component[f[flat,0]]]>=0]
    vertex = np.unique(f[face])
    ids = remap[component[vertex]]
    fid = remap[component[f[face,0]]]
    # Orient along the longest outer edge. Diagonals shared by faces
    # inside an island are omitted when fitting the enclosing rectangle.
    a,b,c = f[face].T
    edges = np.stack((a,b,b,c,c,a),1).reshape(-1,2)
    pairs = edges.min(axis=1).astype(np.int64)*len(p)+edges.max(axis=1)
    _,first,cnt = np.unique(pairs,return_index=True,return_counts=True)
    edge_id = np.repeat(fid,3)
    delta = p[edges[:,1]]-p[edges[:,0]]
    score = length(delta)
    score[first[cnt==1]] += 10.
    order = np.lexsort((score,edge_id))
    best = order[np.r_[edge_id[order][:-1]!=edge_id[order][1:],True]]
    normal,level,safe = patch_planes(p,f[face],fid)
    ex = unit(delta[best]-normal*dot(delta[best],normal)[:,None])
    ey = unit(np.cross(normal,ex))
    # A connected cylinder can have its longest edge almost parallel
    # to the averaged normal. It belongs in the vertex-lit mesh.
    safe &= length(ey)>.999
    axes = np.stack((ex,ey),1)
    xy = np.sum(axes[ids]*p[vertex,None,:],axis=2)
    lo = np.full((len(chosen),2),np.inf,np.float32)
    hi = -lo.copy()
    np.minimum.at(lo,ids,xy)
    np.maximum.at(hi,ids,xy)
    origin = normal*level[:,None]+np.sum(axes*lo[:,:,None],axis=1)
    result = Islands(hi-lo,lo,axes,ids,vertex,face,fid,xy-lo[ids],normal,origin,areas[chosen])
    return result.subset(safe)


# High texel density on the small, detailed panels that the pilot can
# approach. An entire end cone or the back of a rack gets a coarser grid.
def layout(parts,maximum=3328,width=None,max_height=None):
    density = np.clip(161.*(.43/np.maximum(.06,parts.size.max(axis=1)))**.51,87,420)
    pad = 3
    # Landscape orientation makes a long slender panel cheap to pack.
    flip = parts.size[:,0] < parts.size[:,1]
    axes = parts.axes.copy()
    xy = parts.xy.copy()
    size = parts.size.copy()
    axes[flip] = axes[flip,::-1]
    xy[flip[parts.idx]] = xy[flip[parts.idx],::-1]
    size[flip] = size[flip,::-1]
    pixels = np.maximum(np.ceil(density[:,None]*size),3).astype(np.int32)+1
    wanted = int(ceil(np.sqrt(np.prod(pixels+2*pad,axis=1).sum()*1.12)/256))*256
    extent = width or min(maximum,max(512,wanted))
    max_height = max_height or extent
    scale = min(1.0,np.sqrt(extent*max_height)/wanted)
    for _ in range(32):
        shape = np.maximum(np.rint((pixels-1)*scale).astype(np.int32),2)+1
        rect = np.zeros((len(shape),4),np.int32)
        rect[:,2:] = shape
        # Fill existing shelves before adding height. Adjacent islands
        # never share a texel, including the border used for filtering.
        shelves = []
        y = 0
        for i in np.lexsort((-shape[:,0],-shape[:,1])):
            w,h = (int(v)+pad*2 for v in shape[i])
            start = next((s for s in shelves if s[0]+w<=extent),None)
            if start is None:
                if w>extent or y+h>max_height:break
                start = [0,y]
                shelves.append(start)
                y += h
            rect[i,0:2] = (start[0]+pad,start[1]+pad)
            start[0] += w
        else:
            height = int(ceil(y/64)*64)
            spacing = size/(shape-1)
            steps = axes * spacing[:,:,None]
            fields = np.stack((parts.origin,steps[:,0],steps[:,1],parts.normal),axis=1)
            at = parts.idx
            points = rect[at,:2]+.5+xy/np.maximum(spacing[at],1.e-9)
            uv = np.clip(points/np.array([extent,height]),0,1).astype(np.float32)
            texels = int(np.prod(shape,axis=1).sum())
            print('  charts',len(shape),'grid',extent,height,'M samples',round(texels/1e6,3),
                  'median pitch',round(1000*np.median(spacing),2),'mm',flush=True)
            return extent,height,fields.astype(np.float32),rect,uv,pad
        scale *= .953
    raise ValueError('Could not fit cabin lighting into the atlas')
