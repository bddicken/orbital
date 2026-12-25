"""Local light from permanent instrument lenses, in the fixture chart UVs.

Keep only illuminated tiles. The top 256 rows of the image are a lookup
table, followed by 16-square tiles with a one-pixel bilinear guard. One
table entry addresses a tile by column and row. Zero means no light.
"""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from PIL import Image
from radiance import read
from radiance.charts import dot, length, unit
from work_light import recover, change

TABLE = 256
REACH = .078


def pack(image,compact=False):
    # Both tables share the same addresses. Average radiant energy, not
    # the square-root encoding, when halving the texel resolution.
    tile=8 if compact else 16
    pitch=tile+2
    h,w=image.shape[:2]
    if compact:
        e=image.astype(np.float32)**2
        h,w=h//2,w//2
        image=np.rint(np.sqrt(e.reshape(h,2,w,2,3).mean(axis=(1,3)))).astype(np.uint8)
    if h>tile*TABLE or w>tile*TABLE:
        raise ValueError('Indicator map exceeds page table')
    # Leave a copy of the neighboring texels in the border of each tile.
    # Filter across a tile boundary without touching an unrelated patch.
    height,width=(h+tile-1)//tile,(w+tile-1)//tile
    values=np.pad(image,((1,1+height*tile-h),(1,1+width*tile-w),(0,0)))
    cells=np.lib.stride_tricks.sliding_window_view(values,(pitch,pitch),axis=(0,1))[::tile,::tile]
    y,x=np.where(cells.max(axis=(2,3,4))>0)
    cols=max((TABLE+pitch-1)//pitch,int(np.ceil(np.sqrt(len(y)))))
    rows=(len(y)+cols-1)//cols
    if cols>255 or rows>255:raise ValueError('Indicator index overflow')
    packed=np.zeros((TABLE+rows*pitch,cols*pitch,3),np.uint8)
    for k,(j,i) in enumerate(zip(y,x)):
        a,b=k%cols,k//cols
        packed[j,i]=[a+1,b,0]
        v,u=TABLE+b*pitch,a*pitch
        packed[v:v+pitch,u:u+pitch]=cells[j,i].transpose(1,2,0)
    return packed


def light(scene,p,n,source):
    """Return linear irradiance divided by pi for a small domed source."""
    rgb=np.array(source['rgb'],np.float32)
    normal=np.array(source['normal'],np.float32)
    at=np.array(source['at'],np.float32)
    radius=source['r']
    up=np.float32([0,1,0] if abs(normal[1])<.91 else [0,0,1])
    u=unit(np.cross(normal,up))*radius*.807
    v=np.cross(normal,u)
    result=np.zeros(len(p),np.float32)
    # The rounded crown transmits a little light back onto the washer.
    # Test four points on its rim so the contact shadow wraps the flange.
    for pos in (at-u,at+u,at-v,at+v):
        delta=pos-p
        dist=np.maximum(length(delta),.0001)
        direction=delta/dist[:,None]
        incident=dot(direction,n)
        limit=(incident>0)&(dist<REACH)
        if not np.any(limit):continue
        hits=scene.run(p[limit],delta[limit],query='DISTANCE')
        front=np.maximum(0,-dot(direction[limit],normal))
        falloff=np.clip((REACH-dist[limit])/.032,0,1)
        cosine=incident[limit]*(.24+.76*front)*falloff
        result[limit]+=(hits>.9999)*cosine/(dist[limit]**2+radius**2)
    return (3.12*.25*radius**2*result)[:,None]*rgb


def expose(scene,rect,axes,sources,image):
    origin,u,v,normal=axes.transpose(1,0,2)
    extent=rect[:,2:]-1
    xyz=u*extent[:,0,None]+v*extent[:,1,None]
    center=origin+.5*xyz
    size=np.stack((length(u),length(v)),axis=1)
    a,b=unit(u),unit(v)
    page={}
    for source in sources:
        delta=source['at']-center
        depth=dot(delta,normal)
        pos=np.stack((dot(delta,a),dot(delta,b)),axis=1)
        outside=np.maximum(0,np.abs(pos)-.5*extent*size)
        use=np.where((depth>=-source['r']) & (depth**2+dot(outside,outside)<REACH**2))[0]
        if not len(use):continue
        local=pos[use]/size[use]+extent[use]*.5
        radius=REACH/size[use]
        low=np.maximum(0,np.floor(local-radius).astype(int))
        high=np.minimum(extent[use]+1,np.ceil(local+radius).astype(int)+1)
        points=[]
        for i,(x0,y0),(x1,y1) in zip(use,low,high):
            y,x=np.mgrid[y0:y1,x0:x1]
            points.append(np.stack((np.full(x.size,i),x.ravel(),y.ravel()),axis=1))
            if i not in page:
                page[i]=np.zeros((rect[i,3],rect[i,2],3),np.float32)
        ids,x,y=np.concatenate(points).T
        n=normal[ids]
        p=origin[ids]+u[ids]*x[:,None]+v[ids]*y[:,None]+n*.000237
        energy=light(scene,p.astype(np.float32),n,source)
        first=0
        for i,patch in zip(use,points):
            last=first+len(patch)
            page[i][y[first:last],x[first:last]]+=energy[first:last]
            first=last
    for i,field in page.items():
        x,y,w,h=rect[i]
        # Cut off very faint contributions before tile compaction.
        field[field<.00012]=0
        if not field.any():continue
        pixels=np.rint(255*np.sqrt(np.clip(field,0,1))).astype(np.uint8)
        image[y-1:y+h+1,x-1:x+w+1]=np.pad(pixels,((1,1),(1,1),(0,0)),mode='edge')


def bake(path,force=False):
    dst=path.with_suffix('.signals.webp')
    small=path.with_suffix('.signals-small.webp')
    stamp=path.with_suffix('.signal-stamp')
    digest=hashlib.blake2s(Path(__file__).read_bytes())
    for ext in ('.bin','.rgb','.uv','.parts','.faces','.illumination.webp','.signals'):
        digest.update(path.with_suffix(ext).read_bytes())
    for file in ('work_light.py','radiance/charts.py','radiance/motion.py'):
        digest.update((Path(__file__).parent/file).read_bytes())
    key=digest.hexdigest()
    if not force and dst.is_file() and small.is_file() and stamp.is_file() and stamp.read_text()==key:return
    sources=json.loads(path.with_suffix('.signals').read_text())
    p,n,f,_,solid=read(path,True)
    w,h,rect,chart,selected,paired=recover(path,p,n,f)
    out=np.zeros((h,w,3),np.uint8)
    parts=json.loads(path.with_suffix('.parts').read_text())
    # A light on a fixed rack must not move with the door in front
    # of it. Sample both receiving positions in the same atlas layout
    # as the main lighting, including drawers mounted behind a cover.
    def cast(x,axes,keep,shift):
        if not keep.any():return
        scene=rtcore_scene.EmbreeScene()
        geometry=TriangleMesh(scene,x,solid)
        offset=shift[keep,None]*np.array([w//2,0,0,0],np.int32)
        expose(scene,rect[keep]+offset,axes[keep],sources,out)
        del scene,geometry
    if parts:
        q,m,turned,_=change(parts,p,n,chart,selected,False)
        a,_,extended,insert=change(parts,q,m,turned,selected,True)
        cast(p,chart,~insert,np.zeros_like(paired))
        cast(q,turned,paired,~insert)
        cast(a,extended,insert,insert)
    else:
        cast(p,chart,~paired,paired)
    packed=pack(out)
    Image.fromarray(packed).save(dst,lossless=True,method=4)
    Image.fromarray(pack(out,True)).save(small,lossless=True,method=4)
    stamp.write_text(key)
    print(path.stem,len(sources),'optics,',np.count_nonzero(out.max(axis=2)),
          'lit samples,',packed.shape[:2],dst.stat().st_size//1024,'KiB',flush=True)


if __name__=='__main__':
    for name in sys.argv[1:]:
        if not name.startswith('--'):
            bake(Path('.work/interior')/(name+'.bin'),'--rebake' in sys.argv)

