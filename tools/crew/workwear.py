"""Cargo pockets and hook-and-loop strips in the trousers' cutting pattern."""
import numpy as np
from scipy.spatial import cKDTree
from mesh import Mesh, merge


# The two legs share the same UV island. Find the three vertices directly
# under each new point, using the same triangle diagonal as the exporter.
# Interpolate the binding as well as the position, so the pocket follows
# the bend of the cloth instead of moving as a rigid patch on a bone.
class Leg:
    def __init__(self, cloth, side, normals):
        self.cloth = cloth
        self.normals = normals
        ix = cloth.points[cloth.faces,0].mean(axis=1)*side > 0
        cuts = [0,1,2,0,2,3]
        self.indices = cloth.faces[ix][:,cuts].reshape(-1,3)
        triangles = cloth.uv[ix][:,cuts].reshape(-1,3,2)
        # Seam returns at the trouser cuff can have zero UV area.
        area = np.abs(np.linalg.det(triangles[:,1:]-triangles[:,:1]))
        valid = area>1e-12
        triangles = triangles[valid]
        self.indices = self.indices[valid]
        self.centres = cKDTree(triangles.mean(axis=1))
        self.start = triangles[:,0]
        self.basis = np.linalg.inv(triangles[:,1:]-self.start[:,None])

    def panel(self, pattern, height, atlas=None):
        points = pattern.reshape(-1,2)
        near = self.centres.query(points,k=12)[1]
        ab = np.einsum('nki,nkij->nkj',points[:,None]-self.start[near],self.basis[near])
        bary = np.concatenate((1-ab.sum(axis=2,keepdims=True),ab),axis=2)
        row = np.arange(len(points)),bary.min(axis=2).argmax(axis=1)
        if bary[row].min() < -1e-5:
            raise ValueError('Panel outside the trouser pattern')
        def sample(a):
            return np.einsum('ni,nij->nj',bary[row],a[self.indices[near[row]]])
        p, n = sample(self.cloth.points), sample(self.normals)
        w = pattern.shape[1]
        j = np.arange(len(points)).reshape(-1,w)[:-1,:-1].ravel()
        faces = j[:,None]+[0,1,w+1,w]
        a,b,c,d = np.moveaxis(p[faces],1,0)
        if np.einsum('ij,ij->',np.cross(c-a,d-b),n[j])<0:
            faces = faces[:,[0,3,2,1]]
        p += n*height.reshape(-1,1)*.001
        uv = points if atlas is None else atlas.reshape(-1,2)
        return Mesh(p,faces,uv[faces],sample(self.cloth.weights))


def pattern(u,v,corners):
    a,b,c,d = np.array(corners)
    x,y = u[:,:,None],v[:,:,None]
    return (1-y)*((1-x)*a+x*b)+y*((1-x)*d+x*c)


def strip(leg, corners, pocket_height=None):
    # Leave the stitched rim down against the cloth. The hooked pile
    # stands just proud of it, with an eased outline at the corners.
    u,v = np.meshgrid([0,.02,.07,.16,.26,.36,.46,.56,.66,.76,.86,.94,.98,1],
                      [0,.083,.28,.5,.72,.917,1])
    corner = np.clip(1-np.minimum(u,1-u)/.05,0,1)*np.clip(1-np.minimum(v,1-v)/.2,0,1)
    u = u+.008*corner*(1-2*u)
    v = v+.027*corner*(1-2*v)
    uv = pattern(u,v,corners)
    edge = np.minimum(np.minimum(u,1-u)*4,np.minimum(v,1-v))
    height = 2.9*np.clip(edge/.078,0,1)-.6
    if pocket_height:
        s,t = np.moveaxis(uv,2,0)
        uv,height = pocket_height(s,t,height)
    atlas = np.stack([.036+.09*u,.044+.024*v],axis=-1)
    return leg.panel(uv,height,atlas)


def pocket(leg,corners,depth,tape=False):
    # Three rows turn each outer edge down into the seam. Leave a pleat
    # on either side and ease the fabric across the middle of the pouch.
    x = [0,.018,.041,.12,.21,.31,.41,.5,.59,.69,.79,.88,.959,.982,1]
    y = [0,.024,.061,.12,.185,.235,.26,.28,.303,.37,.47,.58,.69,.79,.88,.945,.978,1]
    u,v = np.meshgrid(x,y)
    uv = pattern(u,v,corners)
    def height(u,v):
        edge = np.minimum.reduce([u,v,1-u,1-v])
        shoulder = np.clip(edge/.04,0,1)
        roll = np.cos(u*np.pi*4.1+v*1.7)*.094
        return (depth*(.56+.38*np.sin(v*np.pi)+roll)*shoulder-1.4*(1-shoulder))
    body = leg.panel(uv,height(u,v))
    # The lip folds under at the free edge. A shallow downturn at both
    # corners casts a separate shadow on the pouch when the knee flexes.
    u,v = np.meshgrid(x,[-.012,0,.024,.061,.12,.185,.235,.26,.28,.275,.24])
    drop = height(u,v)+2.6+.82*np.cos((u+.17)*np.pi*3)
    drop[0] = -1.5
    drop[-2] -= 2
    drop[-1] -= 5.1
    flap = leg.panel(pattern(u,v,corners),drop)
    panels = [body,flap]
    if tape:
        def on_pouch(s,t,h):
            return pattern(s,t,corners),height(s,t)+h
        panels.append(strip(leg,[(.39,.4),(.39,.83),(.6,.83),(.6,.4)],on_pouch))
    return panels


def workwear(cloth, rows):
    result = [cloth]
    normals = cloth.normals()
    for side in (-1,1):
        leg = Leg(cloth,side,normals)
        # These corners follow the existing stitched outlines on the
        # cargo texture. Keep the lower flap below the kneecap.
        result.extend(pocket(leg,[(.427,.344),(.536,.363),(.536,.514),(.441,.507)],12,tape=True))
        result.extend(pocket(leg,[(.481,.662),(.591,.643),(.578,.798),(.492,.799)],8))
        for v in [.425,.34,.263][:rows]:
            result.append(strip(leg,[(.565,v),(.65,v-.002),(.65,v+.022),(.565,v+.024)]))
    return merge(*result)


def pile(colour, normal):
    # An unused corner of the cargo map holds one short roll of loop
    # tape. Use a separate random sequence to preserve the skin maps.
    n = len(colour)
    ys = slice(round(.033*n),round(.079*n))
    xs = slice(round(.027*n),round(.135*n))
    v,u = np.mgrid[ys,xs]/n
    x,y = (u-.036)*n,(v-.044)*n
    width,height = .09*n,.024*n
    dx,dy = np.minimum(x,width-x),np.minimum(y,height-y)
    margin = np.minimum(dx,dy)
    rng = np.random.default_rng(2081)
    tufts = rng.normal(size=x.shape)+.4*np.sin(1.3*y+.6*np.sin(x*1.6))
    hem = np.clip((margin-5)*.65,0,1)
    stitch = np.cos(np.where(dx<dy,y,x)*.98)
    thread = np.exp(-((margin-3)/1.2)**2) * stitch
    base = 107+tufts*(6+11*hem)+thread*42+13*(1-hem)
    colour[ys,xs] = base[:,:,None]*np.array([.96,.977,.963])
    b,a = np.gradient(2.4*thread+tufts*(.43+hem))
    normal[ys,xs] = np.stack([128-21*a,128+21*b,np.full_like(a,247)],axis=-1).clip(0,255)
