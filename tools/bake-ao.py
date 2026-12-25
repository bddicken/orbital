"""Offline hemisphere visibility for the IGOAL mesh. Requires numpy and embreex."""
import numpy as np
import os,sys
prefix=sys.argv[1] if len(sys.argv)>1 else ".work/scene"
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
positions, normals, faces, offset=[],[],[],0
with open(prefix+'.bin','rb') as f:
    while f.tell()<os.stat(f.name).st_size:
        n,i=np.fromfile(f,np.int32,2)
        positions.append(np.fromfile(f,np.float32,3*n).reshape((-1,3)))
        normals.append(np.fromfile(f,np.float32,3*n).reshape((-1,3)))
        faces.append(np.fromfile(f,np.int32,i).reshape((-1,3))+offset)
        offset+=n
P,N,F=map(np.concatenate,(positions,normals,faces))
scene=rtcore_scene.EmbreeScene()
geo=TriangleMesh(scene,P,F)
# A Fibonacci lattice shared in world space keeps vertices on flat sheet metal coherent.
count=int(os.getenv('AO_SAMPLES', '72'))
k=np.arange(count)+.5
y=1-2*k/count
r=np.sqrt(1-y*y)
omega=k*2.399963229728653
rays=np.stack([r*np.cos(omega),y,r*np.sin(omega)],-1).astype(np.float32)
total=np.zeros(len(P),np.float32)
occluded=np.zeros_like(total)
origins=P+N*.007
for i,ray in enumerate(rays):
    w=(N*ray).sum(axis=1)
    sel=np.where(w>0)[0]
    d=np.empty_like(origins[sel])
    d[:]=ray
    result=scene.run(origins[sel],d,query='DISTANCE')
    total[sel]+=w[sel]
    occluded[sel]+=np.maximum(0,1-np.maximum(0,result)/2.6)**2*w[sel]
    if i%8==0:print('Lighting pass',i+1,'/',count,flush=True)
light=np.clip(1-occluded/np.maximum(total,.01),0,1)
np.round(255*(.28+.72*light**1.25)).astype('uint8').tofile(prefix+'.ao')
print('Mean visibility',light.mean())
