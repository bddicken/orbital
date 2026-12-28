"""Geometry utilities for a clothed, skinned crew member. Lengths in metres."""
import numpy as np
from dataclasses import dataclass, field


@dataclass
class Mesh:
    points: np.ndarray
    faces: np.ndarray
    uv: np.ndarray
    weights: np.ndarray = None
    shapes: dict = field(default_factory=dict)

    def masked(self, mask):
        """Compact a face subset, also removing any unreferenced skin."""
        faces = self.faces[mask]
        use, indices = np.unique(faces.ravel(), return_inverse=True)
        return Mesh(self.points[use], indices.reshape(faces.shape), self.uv[mask],
                    self.weights[use] if self.weights is not None else None,
                    {n: values[use] for n, values in self.shapes.items()})

    def subdivide(self, passes=1):
        """Catmull-Clark on the connected topology. Texture seams remain split."""
        geom = self
        for _ in range(passes):
            quads = geom.faces
            nxt = np.roll(quads, -1, axis=1)
            vertex_count = len(geom.points)
            edges, edge_ids, counts = np.unique(
                np.minimum(quads,nxt)*vertex_count + np.maximum(quads,nxt),
                return_inverse=True, return_counts=True)
            edge_ids = edge_ids.reshape(quads.shape)
            a = edges // vertex_count
            b = edges % vertex_count
            open_edges = counts == 1

            def surface(values):
                face_pt = values[quads].mean(axis=1)
                midpoints = (values[a]+values[b])*.5
                edge_pt = midpoints*2
                for k in range(4):
                    np.add.at(edge_pt, edge_ids[:,k], face_pt)
                edge_pt /= (counts+2)[:,None]
                edge_pt[open_edges] = midpoints[open_edges]
                total = np.zeros_like(values)
                for k in range(4):
                    np.add.at(total, quads[:,k], face_pt+2*midpoints[edge_ids[:,k]])
                degree = np.bincount(quads.ravel(), minlength=vertex_count).clip(1)[:,None]
                vertex_pt = (total/degree+(degree-3)*values)/degree
                if np.any(open_edges):
                    total.fill(0)
                    np.add.at(total, a[open_edges], values[b[open_edges]])
                    np.add.at(total, b[open_edges], values[a[open_edges]])
                    valence = np.bincount(np.r_[a[open_edges],b[open_edges]], minlength=vertex_count)
                    border = valence>0
                    vertex_pt[border] = .75*values[border]+.25*total[border]/valence[border,None]
                return np.vstack([vertex_pt,edge_pt,face_pt])

            texture = geom.uv
            uv_mid = (texture+np.roll(texture,-1,axis=1))*.5
            uv_center = np.broadcast_to(texture.mean(axis=1,keepdims=True),texture.shape)
            uv = np.stack((texture,uv_mid,uv_center,np.roll(uv_mid,1,axis=1)),axis=2)
            ring = edge_ids+vertex_count
            center = np.arange(len(quads))[:,None]+len(edges)+vertex_count
            faces = np.stack((quads,ring,np.broadcast_to(center,quads.shape),np.roll(ring,1,axis=1)),axis=2)
            geom = Mesh(surface(geom.points),faces.reshape(-1,4),uv.reshape(-1,4,2),
                        surface(geom.weights) if geom.weights is not None else None,
                        {n:surface(v) for n,v in geom.shapes.items()})
        return geom

    def normals(self):
        q = self.points[self.faces]
        normal = np.cross(q[:,2]-q[:,0], q[:,3]-q[:,1])
        area = np.linalg.norm(normal,axis=1,keepdims=True).clip(1e-12)
        normals = np.zeros_like(self.points)
        for k in range(4):
            np.add.at(normals,self.faces[:,k],normal/np.sqrt(area))
        return normals/np.linalg.norm(normals,axis=1,keepdims=True).clip(1e-12)


def load_obj(path, group=None):
    points,uv,indices,corners = [],[],[],[]
    tag = None
    with path.open() as source:
        for line in source:
            if line.startswith('v '):
                points.append(list(map(float,line.split()[1:4])))
            elif line.startswith('vt '):
                uv.append(list(map(float,line.split()[1:3])))
            elif line.startswith('g '):
                tag = line.split()[1]
            elif line.startswith('f ') and (group is None or group==tag):
                face = [s.split('/') for s in line.split()[1:]]
                if len(face)!=4:
                    raise ValueError('Expected quads in '+path.name)
                indices.append([int(pair[0])-1 for pair in face])
                corners.append([int(pair[1])-1 for pair in face])
    tex = np.array(uv)[np.array(corners)]
    tex[...,1] = 1-tex[...,1]
    return Mesh(np.array(points),np.array(indices),tex)


def merge(*surfaces):
    counts = np.cumsum([0]+[len(m.points) for m in surfaces])
    return Mesh(np.vstack([m.points for m in surfaces]),
                np.vstack([m.faces+k for m,k in zip(surfaces,counts)]),
                np.vstack([m.uv for m in surfaces]),
                np.vstack([m.weights for m in surfaces]))


def loft(rings, weights):
    """Wrap a set of elliptical profiles about the U axis."""
    count, sides, _ = rings.shape
    i,j = np.meshgrid(np.arange(count-1),np.arange(sides),indexing='ij')
    u = np.stack([j,j,j+1,j+1],axis=-1).reshape(-1,4)
    v = np.stack([i,i+1,i+1,i],axis=-1).reshape(-1,4)
    faces = v*sides+u%sides
    uv = np.stack([u/sides,v/(count-1)],axis=-1)
    return Mesh(rings.reshape(-1,3),faces,uv,weights.reshape(count*sides,-1))


def boundary(garment, predicate):
    a = garment.faces.ravel()
    b = np.roll(garment.faces,-1,axis=1).ravel()
    n = len(garment.points)
    _, ix, count = np.unique(np.minimum(a,b)*n+np.maximum(a,b),return_index=True,return_counts=True)
    ix = ix[count==1]
    ix = ix[predicate(garment.points[a[ix]]) & predicate(garment.points[b[ix]])]
    return ix,a[ix],b[ix]


def hem(garment, predicate, profile):
    """Sew a folded boundary onto a set of open fabric edges. Duplicate the
    cloth weights along the fold to avoid cracking at any elbow/knee angle.
    """
    ix,a,b = boundary(garment,predicate)
    if not len(ix):
        return
    ends,index = np.unique([a,b],return_inverse=True)
    v,w = index.reshape(2,-1)
    start = ends
    uv = garment.uv.reshape(-1,2)
    uv_b = np.roll(garment.uv,-1,axis=1).reshape(-1,2)[ix]
    uv_a = uv[ix]
    # Fold back into the fabric island. Sample at the local texel density
    # along the face, including on mirrored patterns and return seams.
    def across(k):
        side = np.roll(garment.uv,k,axis=1).reshape(-1,2)[ix]
        other = np.roll(garment.faces,k,axis=1).ravel()[ix]
        return side,garment.points[other]
    last = garment.points[ends]
    dx,px = across(1)
    dy,py = across(2)
    def length(a):
        return np.linalg.norm(a,axis=-1,keepdims=True).clip(1e-8)
    ua = (dx-uv_a)/length(px-last[v])
    ub = (dy-uv_b)/length(py-last[w])
    # Turn in the local plane of the sleeve or leg. A fixed vertical
    # return cuts through the outside at every deep fold in the fabric.
    rim = last
    normal = garment.normals()[ends]
    up = np.zeros_like(rim)
    np.add.at(up,v,px-rim[v])
    np.add.at(up,w,py-rim[w])
    up -= (up*normal).sum(axis=1,keepdims=True)*normal
    up /= length(up)
    for inset,rise in profile:
        points = rim+.001*(up*rise-normal*inset)
        outer = len(garment.points)+np.arange(len(ends))
        garment.points = np.vstack([garment.points,points])
        garment.weights = np.vstack([garment.weights,garment.weights[ends]])
        garment.faces = np.vstack([garment.faces,np.column_stack((start[w],start[v],outer[v],outer[w]))])
        step = length(points-last)
        next_a,next_b = uv_a+ua*step[v],uv_b+ub*step[w]
        garment.uv = np.vstack([garment.uv,np.stack([uv_b,uv_a,next_a,next_b],axis=1)])
        start,last = outer,points
        uv_a,uv_b = next_a,next_b

