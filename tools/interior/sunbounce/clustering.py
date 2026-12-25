"""Compress the matrix of diffuse transfer without building a dense copy."""
from heapq import heappop, heappush
from time import perf_counter
import numpy as np
from scipy.sparse import csr_matrix


def features(receivers,sky,rank):
    # Randomised subspace iteration. Project onto a compact set of
    # directions only while clustering, to avoid storing billions of
    # coefficients. The final lighting curves use the full paths.
    rng=np.random.default_rng(16)
    rank=min(rank,min(sky.shape),receivers.shape[0])
    x=rng.standard_normal((sky.shape[1],rank),np.float32)
    for _ in range(3):
        y=receivers@(sky@x)
        x=np.linalg.qr(sky.T@(receivers.T@y))[0]
    return receivers@(sky@x)


def unit(v):
    return v/max(1.e-10,np.linalg.norm(v))


def partition(values,weight,active,groups):
    # Bisect the group with the greatest angular variance. Use a
    # brightness weight so completely dark crevices do not dominate.
    todo=[]
    def add(index):
        v=values[index]
        mean=unit(weight[index]@v)
        err=weight[index]@np.maximum(0,1-(v@mean)**2) if len(index)>1 else 0
        heappush(todo,(-err,index[0],index,mean))

    add(active)
    while len(todo)<groups:
        score,i,index,center=heappop(todo)
        if score>=-1.e-8:
            heappush(todo,(score,i,index,center))
            break
        v=values[index]
        w=weight[index]
        # Approximate the principal axis perpendicular to the mean.
        d=unit(v[len(index)//2]-center)
        for _ in range(4):
            d=unit((w*((v@d)-(center@d)))@v)
            d=unit(d-center*(d@center))
        for _ in range(5):
            positive=(v@d)>0
            d=unit(v.T@(w*positive))-unit(v.T@(w*~positive))
        if positive.all() or not positive.any():
            heappush(todo,(0,i,index,center))
            continue
        add(index[positive])
        add(index[~positive])
    return np.stack([row[3] for row in todo])


def assign(rows,groups):
    n=len(rows)
    amplitude=np.linalg.norm(rows,axis=1)
    active=np.flatnonzero(amplitude>.0007)
    if not len(active):raise ValueError('No reflected sunlight')
    values=rows/np.maximum(.0001,amplitude[:,None])
    weight=amplitude**.54
    centers=partition(values,weight,active,groups)
    # Compare all the candidates within a bounded working set.
    labels=np.empty(n,np.int32)
    for _ in range(3):
        for i in range(0,n,2048):
            labels[i:i+2048]=np.argmax(values[i:i+2048]@centers.T,axis=1)
        m=csr_matrix((weight,(labels,np.arange(n))),shape=(len(centers),n))
        avg=m@values
        centers=avg/np.maximum(.0001,np.linalg.norm(avg,axis=1,keepdims=True))
    gain=np.maximum(0,np.sum(rows*centers[labels],axis=1))
    return labels,gain


def encode(receivers,sky,groups=1024,rank=112):
    start=perf_counter()
    rows=features(receivers,sky,rank)
    labels,gain=assign(rows,groups)
    # Least squares solution for the common response curve of each
    # group. Every term is nonnegative, so shut panes have no leakage.
    weight=gain/np.maximum(.000001,np.bincount(labels,gain**2)[labels])
    p=csr_matrix((weight.astype(np.float32),(labels,np.arange(len(labels)))),
                 shape=(groups,len(labels)))
    field=((p@receivers)@sky).toarray()
    peak=np.maximum(.000001,field.max(axis=1))
    scale=gain*peak[labels]
    table=np.sqrt(np.clip(field/peak[:,None],0,1))
    points=np.stack([labels%32,labels//32,np.rint(255*np.sqrt(np.clip(scale,0,1)))],axis=1)
    print('  classes',groups,'largest gain',round(float(scale.max()),3),
          round(perf_counter()-start,2),'s',flush=True)
    return points.astype(np.uint8),np.rint(table*255).astype(np.uint8)


def pack(table,side):
    # Each class keeps all its directions together. Neighbouring
    # directions look similar and compress well in a luminance image.
    # Tiles are 2 pixels apart to avoid transfer across WebP blocks.
    count=table.shape[0]
    views=table.shape[1]//(side*side)
    stride=((side+2+3)//4)*4
    tiles=table.reshape(count//16,16,views,side,side)
    extra=stride-side-1
    padded=np.pad(tiles,((0,0),(0,0),(0,0),(1,extra),(1,extra)),mode='edge')
    return padded.transpose(0,3,1,2,4).reshape(-1,16*views*stride)


def unpack(image,side,views):
    stride=((side+2+3)//4)*4
    tiles=image.reshape(-1,stride,16,views,stride).transpose(0,2,3,1,4)
    return tiles[:,:,:,1:side+1,1:side+1].reshape(-1,views*side*side)

