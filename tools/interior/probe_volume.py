"""Directional irradiance for moving occupants, in the same units as the cabin.

Each sample measures diffuse exitance from the finished surfaces and visibility
to the actual emitting area of every local fixture. Static shells, live screens
and each window are distinct linear channels. All coefficients are expressed
in station axes, so adjacent rooms can share the same interpolation lattice.
"""
import hashlib
import json
from pathlib import Path
import struct
import sys
from time import perf_counter
import zlib

import numpy as np
from scipy.spatial import cKDTree
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

from radiance import read
from radiance.motion import resting_faces
from screen_light import tiles,decode


luma=np.float32([.213,.715,.072])


def cosine(directions):
    """Real SH through degree two after clamped-cosine convolution.

    Pair with [1, x, y, z, xy, yz, zx, x²-y², 3z²-1] of the receiver
    normal. A single ray carries its solid angle divided by pi.
    """
    x,y,z=np.moveaxis(directions,-1,0)
    return np.stack((np.full_like(x,.25),.5*x,.5*y,.5*z,
                     .9375*x*y,.9375*y*z,.9375*z*x,
                     .234375*(x*x-y*y),.078125*(3*z*z-1)),axis=-1)


def sphere(count):
    # Antipodal pairs integrate both a constant and the odd terms exactly.
    i=np.arange(count//2)
    y=(i+.5)*2/count
    angle=2.39996322972865*i+.615
    radius=np.sqrt(1-y*y)
    half=np.stack((radius*np.cos(angle),y,radius*np.sin(angle)),axis=1)
    return np.asarray(np.concatenate((half,-half)),np.float32)


def pack(coeff):
    # Square root of the mean, followed by eight signed ratios. For
    # nonnegative radiance the largest possible ratio is exactly two.
    dc=np.maximum(0,coeff[:,:,0])
    mean=np.rint(np.sqrt(np.minimum(dc,4))*127.5).astype(np.uint8)
    scale=np.where(mean>1,63/np.maximum(dc,1.e-8),0)
    tail=np.rint(np.clip(coeff[:,:,1:]*scale[:,:,None],-126,126)).astype(np.int8)
    return np.concatenate((mean[:,:,None],tail.view(np.uint8)),axis=-1)


def spread(origin,axis,count):
    # Cranley-Patterson shifted R2 sequence, symmetric about the emitter.
    i=np.arange(1,count//2+1)
    s=np.stack((((i*.754877666+.13)%1)*2-1,((i*.569840291+.37)%1)*2-1),axis=1)
    return origin+np.vstack((s,-s)).astype(np.float32)@axis


def aperture(pieces,kind):
    # One panel for a lamp, several equal-radiance tiles for a window or
    # monitor. Lamp power is on-axis intensity, independent of panel size.
    u=np.float32(pieces[0].get('u',[0,0,0]))
    v=np.float32(pieces[0].get('v',[0,0,0]))
    center=np.float32([lamp['at'] for lamp in pieces])
    n=np.cross(u,v)
    if np.linalg.norm(n)<1.e-7:
        return center,None,np.float32([pieces[0]['power']])
    n/=np.linalg.norm(n)
    size=40 if kind=='lamp' else 4
    points,energy=[],[]
    for l,at in zip(pieces,center):
        points.append(spread(at,np.float32([l['u'],l['v']]),size))
        energy.extend([l['power']/size]*size)
    return np.vstack(points),n,np.float32(energy)


def direct(scene,points,world,pieces,kind):
    targets,normal,energy=aperture(pieces,kind)
    field=np.zeros((len(points),9),np.float32)
    delta=targets.mean(axis=0)-points
    distance=np.linalg.norm(delta,axis=1)
    limit={'lamp':6.78,'pane':6.,'display':2.8}[kind]
    selected=distance<limit
    if normal is not None:
        selected&=(delta@normal)<-.0001
    active=np.flatnonzero(selected)
    for begin in range(0,len(active),768):
        ids=active[begin:begin+768]
        rays=targets[None]-points[ids,None]
        shape=rays.shape[:2]
        origins=np.repeat(points[ids],shape[1],axis=0)
        hit=scene.run(origins,rays.reshape(-1,3),query='INTERSECT',output=1)
        distance2=np.maximum(np.sum(rays*rays,axis=2),1.e-9)
        visible=hit['tfar'].reshape(shape)>.99989
        ray=rays/np.sqrt(distance2)[:,:,None]
        # Match the finite-source regularisation of the cabin light solve.
        if normal is None:
            projected=1.
            radius2=.013+.044*float(energy[0])
        else:
            projected=np.maximum(0,-(ray@normal))
            radius2=.032*(np.dot(pieces[0]['u'],pieces[0]['u'])+
                            np.dot(pieces[0]['v'],pieces[0]['v']))
        omega=visible*energy*projected/(np.pi*(distance2+radius2))
        field[ids]=np.einsum('ijk,ij->ik',cosine(ray@world),omega)
    return field


def fields(path,grid):
    p,_,_,rho,solid=read(path,True)
    solid=resting_faces(solid,json.loads(path.with_suffix('.parts').read_text()))
    lamps=json.loads(path.with_suffix('.json').read_text())
    has_board=any(l.get('independent') or l['rgb'][1]<.24 for l in lamps)
    panes=grid['panes']
    displays=grid['displays']
    main=6
    outgoing=np.zeros((len(p),main+panes+displays),np.float32)
    lit=np.fromfile(path.with_suffix('.ao'),np.uint8).reshape(-1,3)/np.float32(255)
    total=rho*(4*lit*lit)
    outgoing[:,:3]=total
    if has_board:
        powered=np.fromfile(path.with_suffix('.powered'),np.uint8).reshape(-1,3)
        outgoing[:,3:6]=total*(powered/np.float32(255))
        outgoing[:,:3]-=outgoing[:,3:6]
    if panes:
        sky=np.fromfile(path.with_suffix('.sky'),np.uint8).reshape(-1,panes)
        outgoing[:,main:main+panes]=(rho@luma)[:,None]*(sky/np.float32(255))**2
    if displays:
        samples=np.fromfile(path.with_suffix('.screens'),np.uint8).reshape(-1,4)
        fill=outgoing[:,main+panes:]
        last=json.loads(path.with_suffix('.displays').read_text())[-1]
        fill[:]=decode(samples,displays,'work' in last)
        fill*=(rho@luma)[:,None]
    return p,solid,lamps,outgoing,main

def basis(grid):
    m=np.float32(grid['world']).reshape(4,4)
    return m[:3,:3],m[3,:3]


def contributors(path):
    # Cupola supplies Node 3's pane channels. Both sides must assign
    # them the same slots. The other open passages use the same geometry
    # and lights as the stationary surfaces on their side of the hatch.
    if path.stem in ('cupola','tranquility'):
        return [path.with_name(i+'.bin') for i in ('cupola','tranquility')]
    link=path.with_suffix('.adjacent')
    rooms=json.loads(link.read_text()) if link.exists() else []
    return [path]+[path.with_name(room['id']+'.bin') for room in rooms]


def combine(source,grid):
    grids=[json.loads(other.with_suffix('.grid').read_text()) for other in source]
    axes,offset=basis(grid)
    p,solid,lights,exitance=[],[],[],[]
    pos=0
    panes=grids[0]['panes']
    channels=6+panes+sum(g['displays'] for g in grids)
    screen=6+panes

    for other,entry in zip(source,grids):
        transform,origin=basis(entry)
        turn=transform@axes.T
        step=(origin-offset)@axes.T

        def source_info(kind,pieces,channel,index):
            moved=[]
            for piece in pieces:
                q=dict(piece)
                q['at']=np.float32(q['at'])@turn+step
                for k in ('u','v'):
                    if k in q:
                        q[k]=np.float32(q[k])@turn
                moved.append(q)
            lights.append((kind,moved,channel,other.stem,index))

        local,faces,lamps,values,main=fields(other,dict(entry,panes=panes))
        if len(source)>1:
            expanded=np.zeros((len(local),channels),np.float32)
            expanded[:,:main+panes]=values[:,:main+panes]
            expanded[:,screen:screen+entry['displays']]=values[:,main+panes:]
            values=expanded
        exitance.append(values)
        p.append(local@turn+step)
        solid.append(faces+pos)
        pos+=len(local)
        for idx,lamp in enumerate(lamps):
            separate=lamp.get('independent') or lamp['rgb'][1]<.24
            source_info('lamp',[lamp],3 if separate else 0,idx)
        if entry['panes']:
            for idx,patches in enumerate(json.loads(other.with_suffix('.panes').read_text())):
                source_info('pane',patches,main+idx,idx)
        if entry['displays']:
            for idx,display in enumerate(json.loads(other.with_suffix('.displays').read_text())):
                source_info('display',tiles(display),screen+idx,idx)
            screen+=entry['displays']
    return np.vstack(p),np.vstack(solid),lights,np.vstack(exitance)


def gather(scene,faces,colors,points,axes,isolated=False,count=384):
    rays=sphere(count)
    matrix=cosine(rays@axes)*(4/count)
    light=np.empty((len(points),colors.shape[1],9),np.float32)
    weight=np.empty(len(points),np.float32)
    for start in range(0,len(points),224):
        block=points[start:start+224]
        d=np.tile(rays,(len(block),1))
        hit=scene.run(np.repeat(block,count,axis=0),d,query='INTERSECT',output=1)
        idx=hit['primID']
        valid=idx>=0
        value=np.zeros((len(d),colors.shape[1]),np.float32)
        if not isolated:
            value[~valid,:3]=[.074,.09,.116]
        a,b,c=faces[idx[valid]].T
        u,v=hit['u'][valid,None],hit['v'][valid,None]
        value[valid]=colors[a]*(1-u-v)+colors[b]*u+colors[c]*v
        value[:,:6]=np.minimum(value[:,:6],1.18)
        out=value.reshape(len(block),count,-1).transpose(0,2,1)@matrix
        dist=hit['tfar'].reshape(len(block),count)
        # A sample can land in a cupboard or the solid pressure shell.
        # Reject locations deeply inside geometry, and limit the influence
        # of the cells just behind a stowage bag on the nearby aisle.
        back=valid&(np.sum(d*hit['Ng'],axis=1)>0)
        front=1-back.reshape(len(block),count).mean(axis=1)
        free=np.mean(np.minimum(dist/.376,1.),axis=1)
        weight[start:start+len(block)]=np.minimum(front,free)
        if not isolated:
            out[:,:3,0]+=(.003+.021*free)[:,None]
        light[start:start+len(block)]=out
    return light,weight


def describe(pieces,kind,grid,owner,index,channel):
    axes,offset=basis(grid)
    offsets=np.asarray([p['at'] for p in pieces])
    center=offsets.mean(axis=0)
    # Use the full projected source size for the moving penumbra, not
    # the size of an individual integration tile.
    def radius(name):
        unit=pieces[0].get(name)
        if unit is None:
            return np.zeros(3,np.float32)
        vector=unit/np.linalg.norm(unit)
        extra=np.abs((offsets-center)@vector).max()
        return (unit+extra*vector)@axes
    def vec(x):
        return [round(float(i),6) for i in x]
    return dict(kind=kind,room=owner,index=index,channel=channel,
                at=vec(center@axes+offset),u=vec(radius('u')),v=vec(radius('v')),
                rgb=vec(pieces[0]['rgb']))


def project(path,grid,inputs):
    p,faces,sources,colors=combine(inputs,grid)
    nodes=np.float32(grid['entries']).reshape(-1,7)
    pts=nodes[:,3:6].copy()
    axes,_=basis(grid)
    scene=rtcore_scene.EmbreeScene()
    mesh=TriangleMesh(scene,p,faces)
    enclosed=len(inputs)>1 and path.stem!='tranquility'
    coeff,weight=gather(scene,faces,colors,pts,axes,enclosed)
    spans=[]
    emitters=[]
    for kind,pieces,channel,room,index in sources:
        field=direct(scene,pts,axes,pieces,kind)
        if kind=='lamp':
            coeff[:,channel:channel+3]+=np.float32(pieces[0]['rgb'])[None,:,None]*field[:,None,:]
        else:
            coeff[:,channel]+=field
        # Preserve direct visibility separately to cast shadows from
        # moving bodies without darkening fill from other emitters.
        peak=field[:,0]*4
        if peak.max()>.0004 or kind!='lamp':
            emitters.append(describe(pieces,kind,grid,room,index,channel))
            spans.append(peak)
    del scene,mesh
    power=np.asarray(spans,np.float32).T
    if not len(spans):
        power=np.zeros((len(nodes),0),np.float32)
    # Extend the open-space solution just inside opaque walls. This
    # avoids lighting a hand on a handle from the back of the locker.
    keep=weight>=.465
    if not keep.any():
        raise ValueError('No exposed probes for '+path.stem)
    if not keep.all():
        nearest=cKDTree(pts[keep]).query(pts[~keep])[1]
        coeff[~keep]=coeff[keep][nearest]
        power[~keep]=power[keep][nearest]
    return nodes,coeff,power,emitters,keep


def encode(nodes,coeff,power,emitters,pitch):
    if not np.isfinite(coeff).all() or not np.isfinite(power).all():
        raise ValueError('Non-finite cabin lighting')
    # Spatially adjacent samples of the same component compress together.
    coord=nodes[:,:3].astype(np.int16)
    start=coord.min(axis=0)
    dims=coord.max(axis=0)-start+1
    keys=(coord-start)@np.int32([1,dims[0],int(dims[0])*dims[1]])
    if keys.max()>=65536 or not np.all(np.diff(keys)>0):
        raise ValueError('Invalid volume layout')
    header=json.dumps(dict(version=1,pitch=pitch,start=start.tolist(),dims=dims.tolist(),
                           count=len(nodes),channels=coeff.shape[1],sources=emitters),
                      separators=(',',':')).encode()
    alpha=np.rint(nodes[:,6]*255).astype(np.uint8)
    # Most source visibility is zero. Preserve fractional contributions
    # at the edge of a light with a square-root transfer curve.
    visibility=np.rint(np.minimum(255,np.sqrt(np.maximum(power,0))*90)).astype(np.uint8)
    fields=pack(coeff)
    parts=[struct.pack('<I',len(header)),header,keys.astype('<u2').tobytes(),
           alpha.tobytes(),fields.transpose(1,2,0).tobytes(),visibility.T.tobytes()]
    return zlib.compress(b''.join(parts),7)


def bake(path,force=False):
    start=perf_counter()
    dst=path.with_suffix('.volume')
    stamp=path.with_suffix('.volume-stamp')
    inputs=contributors(path)
    digest=hashlib.blake2s(Path(__file__).read_bytes())
    digest.update(Path(__file__).with_name('screen_light.py').read_bytes())
    for source in inputs:
        digest.update(source.name.encode())
        for extension in ['.bin','.rgb','.ao','.grid','.json','.powered','.displays',
                          '.screens','.panes','.sky','.parts']:
            f=source.with_suffix(extension)
            if f.exists():
                digest.update(f.read_bytes())
    key=digest.hexdigest()
    if not force and dst.exists() and stamp.exists() and stamp.read_text()==key:
        return
    grid=json.loads(path.with_suffix('.grid').read_text())
    nodes,coeff,power,sources,mask=project(path,grid,inputs)
    blob=encode(nodes,coeff,power,sources,grid['pitch'])
    dst.write_bytes(blob)
    stamp.write_text(key)
    center=np.linalg.norm(nodes[:,3:6],axis=1).argmin()
    print(path.stem,len(nodes),'valid',round(mask.mean(),3),'center',coeff[center,:3,0].round(3),
          'sources',len(sources),'KiB',round(len(blob)/1024),'seconds',round(perf_counter()-start,2),flush=True)


if __name__=='__main__':
    root=Path('.work/interior')
    for item in sys.argv[1:]:
        if not item.startswith('--'):
            bake(root/(item+'.bin'),'--rebake' in sys.argv)
