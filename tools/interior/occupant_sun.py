"""Diffuse solar reflection at moving surfaces.

A fixed receiver normal is not available in free space. Measure incident
directional radiance over the sphere at each probe. Keep the colour of
the reflectors, the light direction and each window's response separate.
"""
from pathlib import Path
from time import perf_counter
import hashlib
import json
import struct
import sys
import zlib

from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import numpy as np
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

from probe_volume import basis,cosine,sphere
from radiance import read
from radiance.charts import unit,dot
from sunbounce.sun import sunlit,directions


def hull(paths,panes,limit=3.62):
    """The Cupola includes the adjacent pressure ring and the passage to
    Tranquility. Work in aperture coordinates with a common station grid.
    """
    grids=[json.loads(p.with_suffix('.grid').read_text()) for p in paths]
    axes,origin=basis(grids[0])
    positions,casting,reflectance,coords=[],[],[],[]
    offset=0
    for path,grid in zip(paths,grids):
        turn,c=basis(grid)
        xyz,_,_,rho,solid=read(path,True)
        positions.append(xyz@(turn@axes.T)+(c-origin)@axes.T)
        reflectance.append(rho)
        casting.append(solid+offset)
        offset+=len(xyz)
        coords.append(np.float32(grid['entries']).reshape(-1,7)[:,:3])
    pitch=grids[0]['pitch']
    coord=np.unique(np.vstack(coords).astype(np.int32),axis=0)
    pts=(coord.astype(np.float32)*pitch-origin)@axes.T
    d=cKDTree([p['center'] for p in panes]).query(pts)[0]
    keep=d<limit
    return (np.vstack(positions),np.vstack(casting),np.vstack(reflectance),axes,
            coord[keep],pts[keep],np.float32(np.clip((limit-d[keep])/.86,0,1)))


def exposed(scene,pts,directions):
    # Avoid solving several thousand directions at points behind a rack.
    # A valid neighbour will supply those values at encode time.
    count=len(directions)
    weight=np.zeros(len(pts))
    for k in range(0,len(pts),256):
        block=pts[k:k+256]
        d=np.tile(directions,(len(block),1))
        hit=scene.run(np.repeat(block,count,axis=0),d,output=1)
        dist=hit['tfar'].reshape(len(block),count)
        back=(hit['primID']>=0)&(dot(d,hit['Ng'])>0)
        front=1-back.reshape(len(block),count).mean(axis=1)
        free=np.mean(np.minimum(dist/.376,1.),axis=1)
        weight[k:k+len(block)]=np.minimum(front,free)
    return weight>=.465


def paths_to_walls(scene,xyz,faces,rho,pts,ray,cell):
    """Trace to a representative patch, retaining each ray's albedo.
    A thin panel has different illumination on its two sides.
    """
    lower=xyz.min(axis=0)
    size=np.ceil((xyz.max(axis=0)-lower)/cell+2).astype(int)
    stride=np.int32([6,6*size[0],6*size[0]*size[1]])
    extent=int(np.prod(size)*6)
    if extent>180000000:raise ValueError('Reflector grid too large')
    lookup=np.full(extent,-1,np.int32)
    centers,normals,rows,cols,values=[],[],[],[],[]
    used=0
    count=len(ray)
    for begin in range(0,len(pts),48):
        block=pts[begin:begin+48]
        d=np.tile(ray,(len(block),1))
        o=np.repeat(block,count,axis=0)
        hit=scene.run(o,d,output=1)
        ids=np.flatnonzero((hit['primID']>=0)&(hit['tfar']<6.45))
        q=o[ids]+d[ids]*hit['tfar'][ids,None]
        normal=unit(hit['Ng'][ids])
        normal[dot(normal,d[ids])>0]*=-1
        major=np.argmax(np.abs(normal),axis=1).astype(np.int32)
        side=2*major+(normal[np.arange(len(major)),major]<0)
        labels=(np.maximum(0,(q-lower)/cell).astype(np.int32)@stride)+side
        missing=np.flatnonzero(lookup[labels]<0)
        if len(missing):
            idx,where=np.unique(labels[missing],return_index=True)
            new=missing[where]
            lookup[idx]=np.arange(used,used+len(idx))
            centers.append(q[new])
            normals.append(normal[new])
            used+=len(idx)
        index=faces[hit['primID'][ids]]
        u,v=hit['u'][ids,None],hit['v'][ids,None]
        color=rho[index[:,0]]*(1-u-v)+rho[index[:,1]]*u+rho[index[:,2]]*v
        values.append(color)
        cols.append(lookup[labels])
        rows.append(np.int32(begin*count+ids))
    return (np.vstack(centers),np.vstack(normals),np.concatenate(rows),
            np.concatenate(cols),np.vstack(values))


def transfer(scene,panes,q,n,side):
    from scipy.sparse import vstack
    light=vstack([sunlit(scene,window,q,n,side) for window in panes],format='csr')
    return light.T.tocsr()


def solve(path,count=3456):
    inputs=[path]
    dome=path.stem=='cupola'
    if dome:inputs.append(path.with_name('tranquility.bin'))
    panes=json.loads(path.with_suffix('.apertures').read_text())
    side=33 if dome else 25
    t=perf_counter()
    p,f,rho,axes,coord,pts,edge=hull(inputs,panes)
    scene=rtcore_scene.EmbreeScene()
    geometry=TriangleMesh(scene,p,f)
    vector=sphere(count)
    ray=vector@axes.T
    keep=exposed(scene,pts,sphere(384))
    chosen=np.where(keep)[0]
    print(path.stem,'near',len(pts),'exposed',len(chosen),'rays',len(chosen)*count,flush=True)
    q,n,row,col,rgb=paths_to_walls(scene,p,f,rho,pts[keep],ray,.028 if dome else .038)
    print('  wall patches',len(q),'paths',len(row),round(perf_counter()-t,2),'s',flush=True)
    # Earth occults all rays below the limb. Leave a generous margin
    # beyond grazing rays for refraction and the interpolation stencil.
    sun=np.vstack([directions(pane,side) for pane in panes])@axes
    sky=transfer(scene,panes,q,n,side)
    live=np.flatnonzero((sun[:,1]>-.55)&(np.asarray(sky.sum(axis=0)).ravel()>0))
    sky=sky[:,live].tocsr()
    active=sky.indptr[1:]!=sky.indptr[:-1]
    print('  lit',np.count_nonzero(active),'connections',sky.nnz,round(perf_counter()-t,2),'s',flush=True)
    # Extend the nearest valid result into solids, without diluting the
    # incident light just in front of the surface.
    near=cKDTree(pts[keep]).query(pts)[1]
    use=active[col]
    rows=row[use]
    cols=np.cumsum(active,dtype=np.int32)[col[use]]-1
    bands=cosine(vector)*np.float32(4/count)
    data=project(len(chosen),bands,rows,cols,rgb[use],sky[active],live)
    return coord,near,edge,side,len(panes),data


def project(probes,bands,rows,cols,rgb,sky,live,minimum=2.**-14):
    """Integrate surface radiance into the occupant's directional field.

    Multiply the two sparse transfers one band at a time. The directional
    basis uses the original (unquantized) ray and station coordinates.
    """
    probe,ray=np.divmod(rows,len(bands))

    def field(v):
        reflect=csr_matrix((v,(probe,cols)),shape=(probes,sky.shape[0]),dtype=np.float32)
        result=(reflect@sky).T.tocsr()
        result.sum_duplicates()
        result.eliminate_zeros()
        result.sort_indices()
        return result

    dc=field(rgb.mean(axis=1)*bands[0,0])
    if not dc.nnz:raise ValueError('No visible reflecting surfaces')
    # Preserve dim penumbrae in aggregate. Systematic rounding keeps a
    # proportion of the faintest rays at the smallest storable power.
    mass=np.cumsum(np.minimum(1.,dc.data/minimum),dtype=np.float64)+.5
    whole=np.floor(mass)
    use=whole>np.r_[0.,whole[:-1]]
    angle,node=dc.nonzero()
    angle,node=angle[use],node[use]
    values=np.empty((len(node),9,3),np.float32)
    for k in range(9):
        weight=bands[ray,k]
        for color in range(3):
            moment=field(rgb[:,color]*weight)
            values[:,k,color]=np.asarray(moment[angle,node]).ravel()
    values*=np.maximum(1.,minimum/dc.data[use])[:,None,None]
    print('  sectors',len(live),'records',len(node),'of',dc.nnz,
          'relative flux',round(float(values[:,0].mean(axis=1).sum()/dc.sum()),6),flush=True)
    return live[angle],node,values


# RMS of each (unnormalized) harmonic on uniformly distributed normals.
harmonic_rms=np.sqrt(np.float32([1.,1/3,1/3,1/3,1/15,1/15,1/15,4/15,.8]))


def compress(values,groups):
    """Share lobe shape and chroma, preserving the magnitude for every
    direction and probe. Weight the fit by energy and integrate the
    squared reconstruction error over possible receiver normals.
    """
    if not np.isfinite(values).all():raise ValueError('Non-finite solar field')
    amp=values[:,0].mean(axis=1)
    if np.min(amp)<=0:raise ValueError('Empty solar response')
    groups=min(len(values),groups)
    spherical=harmonic_rms[None,:,None]
    shape=(values*spherical/amp[:,None,None]).reshape(-1,27)
    weight=amp**.9
    rng=np.random.default_rng(142)
    centers=shape[rng.choice(len(shape),groups,replace=False,p=weight/weight.sum())]

    def assign(x):
        return cKDTree(centers,leafsize=16).query(x,eps=.04,workers=3)[1]

    for epoch in range(5):
        if epoch<3 and len(shape)>100000:
            subset=rng.choice(len(shape),100000,replace=False)
            pts,wt=shape[subset],weight[subset]
        else:
            pts,wt=shape,weight
        label=assign(pts)
        mean=csr_matrix((wt,(label,np.arange(len(pts)))),shape=(groups,len(pts)))
        mass=np.asarray(mean.sum(axis=1)).ravel()
        valid=mass>0
        centers[valid]=(mean@pts)[valid]/mass[valid,None]
    code=centers.reshape(-1,9,3)/spherical
    codes=np.rint(np.clip(code*32,-127,127)).astype(np.int8)
    labels=assign(shape).astype('<u2')
    power=np.rint((np.log2(amp)+14)*(255/13)).clip(0,255).astype(np.uint8)
    # Evaluate the actual runtime representation in blocks.
    table=codes.astype(np.float32)
    table/=table[:,0].mean(axis=1)[:,None,None]
    flux=np.zeros(3)
    error=energy=0.
    for start in range(0,len(power),32768):
        section=slice(start,start+32768)
        strength=np.exp2(-14+power[section].astype(np.float32)*(13/255))
        expected=values[section]
        decoded=table[labels[section]]*strength[:,None,None]
        flux+=decoded[:,0].sum(axis=0,dtype=np.float64)
        error+=np.sum(((decoded-expected)*spherical)**2,dtype=np.float64)
        energy+=np.sum((expected*spherical)**2,dtype=np.float64)
    print('  lobes',len(codes),'flux',(flux/values[:,0].sum(axis=0,dtype=np.float64)).round(5),
          'rms',round(float(np.sqrt(error/energy)),5),flush=True)
    return codes,labels,power


def encode(coord,near,edge,side,panes,data,groups,pitch):
    angle,node,values=data
    probes=int(near.max())+1
    start=coord.min(axis=0)
    dims=coord.max(axis=0)-start+1
    cells=int(np.prod(dims))
    if probes>=65536 or cells>65536 or node.max()>=probes or np.any(np.diff(angle)<0):
        raise ValueError('Invalid solar lattice')
    keys=(coord-start)@np.int32([1,dims[0],dims[0]*dims[1]])
    mapping=np.zeros(cells,'<u2')
    mapping[keys]=near+1
    margin=np.zeros(cells,np.uint8)
    margin[keys]=np.rint(edge*255).astype(np.uint8)
    offsets=np.r_[0,np.cumsum(np.bincount(angle,minlength=panes*side*side))].astype('<u4')
    delta=np.diff(np.r_[0,node]).astype('<u2')
    codes,labels,power=compress(values,groups)
    header=json.dumps(dict(version=1,pitch=pitch,start=start.tolist(),dims=dims.tolist(),
                           probes=probes,side=side,panes=panes,groups=len(codes),records=len(node)),
                      separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    parts=[struct.pack('<I',len(header)),header]
    parts.extend(array.tobytes() for array in (offsets,mapping,delta,labels,power,margin,codes))
    return zlib.compress(b''.join(parts),7)


def fingerprint(path):
    root=Path(__file__).parent
    digest=hashlib.blake2s(Path(__file__).read_bytes())
    for source in ['probe_volume.py','radiance/__init__.py','radiance/charts.py','sunbounce/sun.py']:
        digest.update((root/source).read_bytes())
    inputs=[path]
    if path.stem=='cupola':inputs.append(path.with_name('tranquility.bin'))
    for source in inputs:
        for ext in ('.bin','.rgb','.grid'):
            digest.update(source.with_suffix(ext).read_bytes())
    digest.update(path.with_suffix('.apertures').read_bytes())
    return digest.hexdigest()


def bake(path,force=False,compute=solve):
    t=perf_counter()
    dst=path.with_suffix('.fill')
    stamp=path.with_suffix('.fill-stamp')
    key=fingerprint(path)
    if not force and dst.exists() and stamp.exists() and stamp.read_text()==key:return
    grid=json.loads(path.with_suffix('.grid').read_text())
    groups={'cupola':8192,'kibo':4096}.get(path.stem,3072)
    blob=encode(*compute(path),groups,grid['pitch'])
    dst.write_bytes(blob)
    stamp.write_text(key)
    print(path.stem,'reflected light',round(len(blob)/1024),'KiB in',round(perf_counter()-t,2),'s',flush=True)


if __name__=='__main__':
    for name in sys.argv[1:]:
        if not name.startswith('--'):
            bake(Path('.work/interior')/(name+'.bin'),'--rebake' in sys.argv)

