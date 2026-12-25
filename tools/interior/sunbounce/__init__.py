"""Transport of direct sunlight after its first reflection inside a cabin."""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from radiance import key,read
from .gather import gather
from .sun import irradiate
from .clustering import encode,pack


def reflected(path,force=False):
    # Direct sunlight cannot reach the two deep, nadir-facing tunnels.
    # Their diffuse Earth light is handled by the general aperture solve.
    source=path.with_suffix('.apertures')
    panes=json.loads(source.read_text())
    if not panes:
        return
    stamp=path.with_suffix('.sun-stamp')
    result=path.with_suffix('.reflected')
    image=path.with_suffix('.reflected.webp')
    digest=hashlib.blake2s(key())
    for p in [source,path,path.with_suffix('.rgb'),*sorted(Path(__file__).parent.glob('*.py'))]:
        digest.update(p.read_bytes())
    checksum=digest.hexdigest()
    if not force and stamp.is_file() and stamp.read_text()==checksum and result.is_file() and image.is_file():
        return
    p,n,_,rho,solid=read(path,True)
    scene=rtcore_scene.EmbreeScene()
    geo=TriangleMesh(scene,p,solid)
    dome=len(panes)==7
    d2=np.full(len(p),np.inf,np.float32)
    for g in panes:
        distance=np.sum((p-np.array(g['center'],np.float32))**2,axis=1)
        np.minimum(d2,distance,out=d2)
    radius=3.25 if dome else 2.84
    active=np.flatnonzero((rho.max(axis=1)>0)&(d2<radius**2))
    side,groups=(33,1024) if dome else (25,512)
    b=gather(scene,p,n,solid,rho,active,cell=.046 if dome else .063,samples=96 if dome else 52)
    light=irradiate(scene,b,panes,side)
    del geo,scene
    coords,table=encode(b.gather,light,groups,rank=112 if dome else 64)
    scale=np.clip((radius-np.sqrt(d2[active]))/.86,0,1)
    coords[:,2]=np.rint(coords[:,2]*scale)
    output=np.zeros((len(p),3),np.uint8)
    output[active]=coords
    output.tofile(result)
    Image.fromarray(pack(table,side)).save(image,method=4,quality=93)
    stamp.write_text(checksum)
    print('  reflected',path.stem,round(image.stat().st_size/1024),'KiB',flush=True)
