"""Diffuse daylight transfer for each pressure window, including its barrel."""
import hashlib
import json
import sys
from pathlib import Path
from time import perf_counter

import numpy as np
from radiance import key, lined, read, illuminate
from sunbounce import reflected
from sky_reflections import bake_probes
from lighting import adjacent_lighting


def bake(path,force=False):
    src=path.with_suffix('.panes')
    output=path.with_suffix('.sky')
    stamp=path.with_suffix('.sky-stamp')
    digest=hashlib.blake2s(key())
    # Across the open Cupola hatch, the lining in Tranquility receives
    # daylight and returns a fraction of it toward the workstation.
    nearby=path.with_suffix('.adjacent')
    neighbors=json.loads(nearby.read_text()) if nearby.is_file() else []
    dependencies=[Path(__file__),Path(__file__).with_name('sky_reflections.py'),
                  path,path.with_suffix('.rgb'),src]
    if neighbors:
        dependencies.extend([nearby,Path(__file__).with_name('lighting.py')])
    outputs=[output,path.with_suffix('.return.webp')]
    for item in neighbors:
        other=path.with_name(item['id']+'.bin')
        dependencies.extend([other,other.with_suffix('.rgb')])
        outputs.append(other.with_suffix('.sky'))
    linings=[path,*(path.with_name(item['id']+'.bin') for item in neighbors)]
    for file in linings:
        digest.update(lined(file).tobytes())
    for p in dependencies:
        digest.update(p.read_bytes())
    checksum=digest.hexdigest()
    if not force and all(item.is_file() for item in outputs) and stamp.is_file() and stamp.read_text()==checksum:
        return
    begin=perf_counter()
    glass=json.loads(src.read_text())
    p,n,_,rho,solid=read(path,True)
    sizes=[len(p)]
    for item in neighbors:
        other=path.with_name(item['id']+'.bin')
        addition=adjacent_lighting(other,item['matrix'],len(p),[])
        p,n,rho,solid=(np.concatenate(pair) for pair in zip((p,n,rho,solid),addition))
        sizes.append(len(p))
    fine=np.concatenate([lined(file,count)[:,0]>0 for file,count in zip(linings,np.diff([0,*sizes]))])
    result=np.empty((len(p),len(glass)),np.uint8)
    seed=np.zeros_like(p)
    for i,sources in enumerate(glass):
        # Most of a long module has no view of the window. Keep the
        # shadow mesh intact, but skip receivers beyond six metres.
        center=np.array([s['at'] for s in sources],np.float32).mean(axis=0)
        d2=np.sum((p-center)**2,axis=1)
        mask=(d2<36)&(rho.max(axis=1)>0)
        light,access=illuminate(p,n,solid,rho,sources,initial=seed,subset=mask,isolated=True,fine=fine)
        # Encode scalar luminous transfer. The window spectrum and its
        # brightness are evaluated separately during the orbit.
        coeff=light@np.array([.213,.715,.072],np.float32)
        coeff*=np.clip((36-d2)/15,0,1)
        result[:,i]=np.rint(np.sqrt(np.clip(coeff,0,1))*255).astype(np.uint8)
        print('  pane',path.stem,i,'reaches',int(np.count_nonzero(result[:,i])),
              'peak',round(float(coeff.max()),3),'time',round(perf_counter()-begin,2),flush=True)
    if not result.any(axis=0).all():
        raise ValueError('Obstructed window aperture '+str(path))
    start=0
    for target,size in zip([output,*outputs[2:]],sizes):
        result[start:start+size].tofile(target)
        start+=size
    bake_probes(path,p,solid,rho,result)
    stamp.write_text(checksum)


if __name__=='__main__':
    root=Path('.work/interior')
    for room in sys.argv[1:]:
        if not room.startswith('--'):
            path=root/(room+'.bin')
            bake(path,'--rebake' in sys.argv)
            reflected(path,'--rebake' in sys.argv)
