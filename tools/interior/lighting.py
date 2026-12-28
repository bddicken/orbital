"""Bake per-material light transport at the limits of each cabin mechanism."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
from probes import radiance
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from radiance import key, lined, read
from radiance.motion import Motion, encode, powered, resting_faces, solve
from radiance.pages import prepare


def adjacent_lighting(neighbor, matrix, count, lights):
    # Trace the near side of the open hatch into the next room. The
    # neighboring mesh casts shadows and reflects light but remains a
    # separate asset, with its own mapping and collision geometry.
    q,n,_,rho,solid=read(neighbor,True)
    basis=np.asarray(matrix,np.float32).reshape(4,4)
    axes,offset=basis[:3,:3],basis[3,:3]
    for source in json.loads(neighbor.with_suffix('.json').read_text()):
        if source.get('independent') or source['rgb'][1]<.24:
            continue
        source['at']=np.asarray(source['at'])@axes+offset
        for field in ('u','v'):
            if field in source:
                source[field]=np.asarray(source[field])@axes
        lights.append(source)
    return q@axes+offset,n@axes,rho,solid+count


def bake(path):
    stamp=path.with_suffix('.stamp')
    src=Path(__file__)
    digest=hashlib.blake2s(key())
    parts_path=path.with_suffix('.parts')
    if parts_path.exists():
        digest.update(parts_path.read_bytes())
    motions=json.loads(parts_path.read_text()) if parts_path.exists() else []
    shell_path=path.with_suffix('.shell')
    shell=json.loads(shell_path.read_text()) if shell_path.is_file() else None
    if shell:
        digest.update(shell_path.read_bytes())
    sheets=lined(path)
    digest.update(sheets.tobytes())
    for file in [path,path.with_suffix('.json'),path.with_suffix('.rgb'),src,src.with_name('probes.py')]:
        digest.update(file.read_bytes())
    adjacent={}
    nearby=path.with_suffix('.adjacent')
    if nearby.is_file():
        for item in json.loads(nearby.read_text()):
            neighbor=path.with_name(item['id']+'.bin')
            adjacent[neighbor]=item['matrix']
            digest.update(nearby.read_bytes())
            for extension in ['.bin','.rgb','.json']:
                digest.update(neighbor.with_suffix(extension).read_bytes())
    # The general cabin estimate includes light from open hatches.
    # With the adjoining structure present that estimate is disabled.
    # Resolve the long diffuse paths into the windowless ends explicitly.
    enclosed=bool(adjacent) and not json.loads(path.with_suffix('.grid').read_text())['panes']
    digest.update(bytes([enclosed]))
    digest=digest.hexdigest()
    suffixes=['.ao','.light.webp','.illumination.webp','.uv','.faces']
    if motions:
        suffixes+=['.open','.exposed']
    lights=json.loads(path.with_suffix('.json').read_text())
    independent=[lamp for lamp in lights if lamp.get('independent') or lamp['rgb'][1]<.24]
    if independent:
        suffixes.append('.powered')
        if motions:
            suffixes.append('.powered-open')
    if '--rebake' not in sys.argv and stamp.exists() and stamp.read_text()==digest:
        if all(path.with_suffix(ext).is_file() for ext in suffixes):
            return
    P,N,F,C,solid=read(path,True)
    count=len(P)
    if len(sheets) and len(sheets)!=count:
        raise ValueError('Curved lining does not match the cabin mesh')
    for neighbor,matrix in adjacent.items():
        addition=adjacent_lighting(neighbor,matrix,len(P),lights)
        P,N,C,solid=(np.concatenate(pair) for pair in zip((P,N,C,solid),addition))
    isolated=bool(adjacent)
    resting=resting_faces(solid,motions)
    base,visibility=solve(P,N,resting,C,lights,independent,isolated=isolated,
                          fine=lined(path,len(P))[:,0]>0,enclosed=enclosed)
    motion=Motion(base,motions) if motions else None
    if motion:
        motion.solve(solid,C,lights,independent)
    lit,board=base.light,base.board
    scene=rtcore_scene.EmbreeScene()
    geo=TriangleMesh(scene,P,resting)
    radiance(scene,resting,path,lit,adjacent)
    prepare(path,scene,base,F,C,lights,motion,casting=resting,local_count=count,isolated=isolated,shell=shell,
            sheets=sheets if len(sheets) else None,indirect_rays=76 if enclosed else 19)
    del scene,geo
    if motion:
        motion.save(path)
    if board is not None:
        powered(lit[:count],board[:count]).tofile(path.with_suffix('.powered'))
    encode(lit[:count]).tofile(path.with_suffix('.ao'))
    stamp.write_text(digest)
    print(path.name,'visibility',round(visibility.mean(),3),'light',round(lit[:count].mean(),3),flush=True)


if __name__=='__main__':
    rooms=set(x for x in sys.argv[1:] if not x.startswith('--'))
    for path in sorted(Path('.work/interior').glob('*.bin')):
        if not rooms or path.stem in rooms:
            bake(path)

