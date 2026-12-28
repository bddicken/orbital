"""Light reflected into the cabin by the fixed pressure panes.

A single image from the centre of a window sees the wrong part of the
barrel at its edges. Trace a small grid of viewpoints on the glass and
share a focal plane through the main fixtures on the far side of the room.
"""
from pathlib import Path
import hashlib
import json
import sys
import numpy as np
from PIL import Image
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from radiance import read
from radiance.motion import resting_faces
from probes import reflectors


def directions(right,up,inward,size,concentration):
    # Inverse stereographic projection. A little overscan at the tangent
    # keeps bilinear taps within the same image at grazing incidence.
    u=(np.arange(size,dtype=np.float32)+.5)*2/size-1
    x,y=np.meshgrid(u,u)
    radius=np.hypot(x,y)
    disk=radius<=1.005
    # Spend more texels on the room at the centre of the image than
    # on the barrel at grazing incidence. Inverse of the glass shader.
    scale=1/np.maximum(.95,concentration-(concentration-1)*radius)
    x,y=x*scale,y*scale
    z=1-x*x-y*y
    xy=2*x[disk,None]*right+2*y[disk,None]*up
    return disk,xy+z[disk,None]*inward,z[disk,None]


def sample(scene,tri,light,origin,rays):
    trace=scene.run(np.full_like(rays,origin),rays,query='INTERSECT',output=1)
    index=trace['primID']
    hit=index>=0
    a,b,c=tri[index[hit]].T
    u=trace['u'][hit,None]
    v=trace['v'][hit,None]
    color=np.zeros_like(rays)
    color[hit]=light[a]*(1-u-v)+light[b]*u+light[c]*v
    return color


def pane(port,layout,scene,tri,light):
    size=layout['resolution']
    up=np.float32(port['up'])
    inward=-np.float32(port['outward'])
    right=np.cross(up,inward)
    disk,rays,z=directions(right,up,inward,2*size,layout['concentration'])
    out=np.zeros((3*size,3*size,3),np.float32)
    color=np.zeros((*disk.shape,3),np.float32)
    # The four corner samples stay on the glass, just inside the gasket.
    # Start six millimetres inboard to avoid the outer retaining ring.
    center=np.float32(port['center'])+inward*.006
    for j in range(3):
        for i in range(3):
            offset=(right*(i-1)+up*(j-1))*layout['spacing']*port['radius']
            ray=rays-offset*z/layout['focus']
            ray/=np.linalg.norm(ray,axis=1,keepdims=True)
            color[disk]=sample(scene,tri,light,center+offset,ray)
            block=color.reshape(size,2,size,2,3).mean(axis=(1,3))
            out[j*size:(j+1)*size,i*size:(i+1)*size]=block
    return out


def bake(path,force=False):
    parameters=path.with_suffix('.ports')
    output=path.with_suffix('.port.webp')
    stamp=path.with_suffix('.port-stamp')
    code=Path(__file__)
    digest=hashlib.blake2s()
    for file in (code,code.with_name('probes.py'),code.parent/'radiance'/'motion.py',
                 parameters,path,path.with_suffix('.parts'),path.with_suffix('.rgb'),path.with_suffix('.ao')):
        digest.update(file.read_bytes())
    if not force and output.exists() and stamp.exists() and stamp.read_text()==digest.hexdigest():
        return
    layout=json.loads(parameters.read_text())
    p,_,f,_=read(path)
    tri=resting_faces(f,json.loads(path.with_suffix('.parts').read_text()))
    scene=rtcore_scene.EmbreeScene()
    geo=TriangleMesh(scene,p,tri)
    levels=np.fromfile(path.with_suffix('.ao'),np.uint8).reshape(-1,3)
    light=reflectors(path,(levels.astype(np.float32)/127.5)**2)
    images=[pane(port,layout,scene,tri,light) for port in layout['panes']]
    # Supersample in linear light. Cube-root encoding preserves detail
    # in the black barrel and allows highlights well above diffuse white.
    packed=np.rint(np.cbrt(np.clip(np.concatenate(images),0,15.625))*102).astype(np.uint8)
    Image.fromarray(packed).save(output,quality=88,method=4)
    print('  glass',path.stem,len(images),'panes',round(output.stat().st_size/1024),'KiB',flush=True)
    stamp.write_text(digest.hexdigest())


if __name__=='__main__':
    for room in sys.argv[1:]:
        if not room.startswith('--'):
            bake(Path('.work/interior')/(room+'.bin'),'--rebake' in sys.argv)
