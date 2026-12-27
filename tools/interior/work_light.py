"""Resolve the directional work-light field on the same surface charts
as the primary fixtures, including both end positions of sliding hardware.
"""
import hashlib
import json
from pathlib import Path
import sys
from time import perf_counter

import numpy as np
from PIL import Image
from radiance import illuminate,read
from radiance.charts import planar,patch_planes
from radiance.motion import transform
from radiance.pages import sample,filter_samples
from screen_light import tiles


def recover(path,p,n,f):
    """Recover the affine chart frames from the baked UVs. This lets us
    retune a battery light without resampling every ceiling fixture.
    """
    width,height=Image.open(path.with_suffix('.illumination.webp')).size
    face=np.fromfile(path.with_suffix('.faces'),np.uint8)
    uv=np.fromfile(path.with_suffix('.uv'),np.float32).reshape(-1,2)
    if len(p)!=len(uv) or len(f)!=len(face):raise ValueError('Chart topology changed')
    # Only fixed and paired planar charts have affine frames. Curved
    # transfer-bay walls (3) lie outside the reach of the portable lamps.
    which=np.where((face==1)|(face==2))[0]
    v=f[which]
    flat,group,_,area=planar(p,n,v)
    if len(flat)!=len(which):raise ValueError('Non-planar patch')
    _,label=np.unique(group[v[:,0]],return_inverse=True)
    order=np.lexsort((-area,label))
    ids=order[np.r_[True,np.diff(label[order])!=0]]
    tri=v[ids]
    st=uv*np.array([width,height])-.5
    low=np.full((len(tri),2),np.inf)
    high=-low.copy()
    np.minimum.at(low,label,st[v].min(axis=1))
    np.maximum.at(high,label,st[v].max(axis=1))
    if np.max(np.abs(low-np.rint(low)))>.005 or np.max(np.abs(high-np.rint(high)))>.005:
        raise ValueError('Surface outside the light grid')
    low,high=np.rint(low),np.rint(high)
    boxes=np.concatenate((low,high-low+1),axis=1).astype(np.int32)
    s=st[tri]
    normal,level,safe=patch_planes(p,v,label)
    if not np.all(safe):raise ValueError('Rebuild lighting before mapping a bent surface')
    xyz=p[tri].astype(np.float64)
    # Match the plane used for the main fixtures, even when the largest
    # triangle is next to a smooth corner or the axis order was swapped.
    distance=level[:,None]-np.sum(xyz*normal[:,None,:],axis=2)
    xyz+=normal[:,None,:]*distance[:,:,None]
    inverse=np.linalg.inv(s[:,1:]-s[:,0:1])
    axes=inverse@(xyz[:,1:]-xyz[:,0:1])
    origin=xyz[:,0]+((low-s[:,0])[:,None]@axes)[:,0]
    chart=np.concatenate((origin[:,None],axes,normal[:,None]),axis=1).astype(np.float32)
    shared=face[which[ids]]==2
    return width,height,boxes,chart,tri[:,0],shared


def change(parts,p,n,chart,selected,moving):
    q,normal=p.copy(),n.copy()
    posed=chart.copy()
    active=np.zeros(len(chart),bool)
    for part in parts:
        if part.get('transit') or part['inside']!=moving:continue
        span=slice(part['first'],part['first']+part['n'])
        q[span]=transform(part,q[span],True)
        normal[span]=transform(part,normal[span])
        use=(selected>=part['first'])&(selected<part['first']+part['n'])
        active[use]=True
        for col in range(4):
            posed[use,col]=transform(part,posed[use,col],col==0)
    return q,normal,posed,active


def spread(path,display,distance=2.8):
    p,n,f,rho,solid=read(path,True)
    w,h,rect,chart,selected,paired=recover(path,p,n,f)
    parts=json.loads(path.with_suffix('.parts').read_text())
    q,m,turned,_=change(parts,p,n,chart,selected,False)
    a,b,extended,insert=change(parts,q,m,turned,selected,True)
    center=np.float32(display['at'])
    lights=tiles(display)
    scale=8.
    start=perf_counter()
    out=np.zeros((h,w),np.uint8)
    right=np.int32([w//2,0,0,0])
    def cast(x,y,axes,use,shift):
        # Discard distant islands, including those in the other half
        # of a paired map. Large charts are tested by their full extent.
        ext=axes[:,1:3]*(rect[:,2:]-1)[:,:,None]
        midpoint=axes[:,0]+.5*ext.sum(axis=1)
        reach=.5*np.sqrt((ext**2).sum(axis=(1,2)))
        keep=use&(np.linalg.norm(midpoint-center,axis=1)-reach<distance)
        if not keep.any():return
        chosen=axes[keep]
        boxes=rect[keep]+shift[keep,None]*right
        # Visibility sees the entire occluding hull even where the light
        # falls below the threshold for a useful secondary bounce.
        active=np.sum((x-center)**2,axis=1)<distance**2
        lit,_=illuminate(x,y,solid,rho,lights,initial=np.zeros_like(x),subset=active,isolated=True)
        result=sample(x,solid,rho,lights,lit,chosen,w,h,boxes,isolated=True)
        peak=float((result[:,:,0]+result[:,:,1]).max())
        result[:,:,:2]*=scale
        values=filter_samples(result,boxes,chosen,3)
        np.maximum(out,values,out=out)
        print('  work',len(boxes),'patches, peak',round(peak,4),'in',round(perf_counter()-start,2),'s',flush=True)

    # Closed position until a cover has opened. An insert behind a cover
    # then switches from its parked to its fully extended position.
    cast(p,n,chart,~insert,np.zeros_like(paired))
    cast(q,m,turned,paired,~insert)
    cast(a,b,extended,insert,insert)
    return out


def bake(path,force=False):
    displays=json.loads(path.with_suffix('.displays').read_text())
    lights=[d for d in displays if 'work' in d]
    if not lights:return
    if len(lights)>1 or 'work' not in displays[-1]:raise ValueError('Bad work light channel')
    dst=path.with_suffix('.work.webp')
    stamp=path.with_suffix('.work-stamp')
    digest=hashlib.blake2s(Path(__file__).read_bytes())
    digest.update(json.dumps(lights).encode())
    for ext in ('.bin','.rgb','.uv','.parts','.faces','.illumination.webp'):
        digest.update(path.with_suffix(ext).read_bytes())
    for src in ('screen_light.py','radiance/pages.py','radiance/motion.py','radiance/lamps.hpp'):
        digest.update((Path(__file__).parent/src).read_bytes())
    key=digest.hexdigest()
    if not force and dst.exists() and stamp.exists() and stamp.read_text()==key:return
    image=spread(path,lights[0])
    Image.fromarray(image).save(dst,lossless=True,method=4)
    stamp.write_text(key)
    print(path.stem,'work light',dst.stat().st_size//1024,'KiB',flush=True)


if __name__=='__main__':
    for name in sys.argv[1:]:
        if not name.startswith('--'):
            bake(Path('.work/interior')/(name+'.bin'),'--rebake' in sys.argv)
