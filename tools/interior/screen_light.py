"""Transport from the actual emitting face of every working display."""
import hashlib
import json
from pathlib import Path
import sys
from time import perf_counter

import numpy as np
from radiance import illuminate, key, lined, read


def tiles(screen):
    # Split into approximately 8 cm cells to resolve the shadow of the
    # bezel on the keyboard and to avoid a singular source at its hinge.
    w,h=screen['width'],screen['height']
    z=np.array(screen['normal'],np.float32)
    up=np.array(screen['up'],np.float32)
    right=np.cross(up,z)
    at=np.array(screen['at'],np.float32)+z*.00041
    nx,ny=int(np.ceil(w/.08)),int(np.ceil(h/.08))
    u,v=right*(.5*w/nx),up*(.5*h/ny)
    return [dict(at=at+u*(2*i+1-nx)+v*(2*j+1-ny),u=u,v=v,
                 power=w*h/(nx*ny),rgb=[1.,1.,1.]) for i in range(nx) for j in range(ny)]


def encode(transfer,work=False):
    # One four-byte field for all monitors. Small rooms retain four
    # absolute weights. Larger rooms keep the two most visible screens,
    # conserving total radiance where several weak bounces overlap.
    count=len(transfer)
    n=transfer.shape[1]
    out=np.zeros((n,4),np.uint8)
    def quantize(weights):
        return np.rint(255*np.sqrt(np.clip(weights,0,1))).astype(np.uint8)
    if count<=4:
        out[:,:count]=quantize(transfer.T)
    else:
        # An independently switched work light can be much brighter
        # than a screen. Give it a dedicated weight on every receiver.
        if work:
            lamp=quantize(transfer[-1])
            transfer=transfer[:-1]
        total=transfer.sum(axis=0)
        idx=np.arange(n)
        top=np.argmax(transfer,axis=0)
        main=transfer[top,idx]
        transfer[top,idx]=0
        next_id=np.argmax(transfer,axis=0)
        second=transfer[next_id,idx]
        transfer[top,idx]=main
        scale=total/np.maximum(main+second,1.e-8)
        out[:,0]=top
        out[:,1]=quantize(main*scale)
        out[:,2]=next_id
        out[:,3]=quantize(second*scale)
        out[out[:,1]==0]=0
        out[out[:,3]==0,2]=0
        if work:
            # Sixteen sources fit in two nibbles. Keep both LCD weights.
            out[:,0]|=out[:,2]<<4
            out[:,2]=lamp
    return out


def decode(data,count,work=False):
    result=np.zeros((len(data),count),np.float32)
    if count<=4:
        result[:]=(data[:,:count]/np.float32(255))**2
    else:
        row=np.arange(len(data))
        if work:
            first,second=data[:,0]&15,data[:,0]>>4
            result[:,-1]=(data[:,2]/np.float32(255))**2
        else:
            first,second=data[:,0],data[:,2]
        result[row,first]+=(data[:,1]/np.float32(255))**2
        result[row,second]+=(data[:,3]/np.float32(255))**2
    return result


def screens(path,force=False):
    source=path.with_suffix('.displays')
    dst=path.with_suffix('.screens')
    stamp=path.with_suffix('.screen-stamp')
    digest=hashlib.blake2s(key())
    digest.update(lined(path).tobytes())
    for src in (Path(__file__),source,path,path.with_suffix('.rgb')):
        digest.update(src.read_bytes())
    checksum=digest.hexdigest()
    if not force and dst.is_file() and stamp.is_file() and stamp.read_text()==checksum:
        return
    displays=json.loads(source.read_text())
    if not 0<len(displays)<=16:
        raise ValueError('Display light capacity exceeded in '+path.stem)
    start=perf_counter()
    p,n,_,albedo,solid=read(path,True)
    result=np.zeros((len(displays),len(p)),np.float32)
    black=np.zeros_like(p)
    active=albedo.max(axis=1)>0
    fine=lined(path,len(p))[:,0]>0
    for i,display in enumerate(displays):
        d2=np.sum((p-np.asarray(display['at'],np.float32))**2,axis=1)
        mask=(d2<7.84)&active
        light,_=illuminate(p,n,solid,albedo,tiles(display),initial=black,subset=mask,isolated=True,fine=fine)
        result[i]=light@np.array([.213,.715,.072],np.float32)
        result[i]*=np.clip((7.84-d2)/3.19,0,1)
        print('  display',path.stem,i,'peak',round(float(result[i].max()),4),
              'time',round(perf_counter()-start,2),flush=True)
    if np.any(result.max(axis=1)<.0001):
        raise ValueError('Obstructed display in '+path.stem)
    encode(result,'work' in displays[-1]).tofile(dst)
    stamp.write_text(checksum)


if __name__=='__main__':
    for room in sys.argv[1:]:
        if not room.startswith('--'):
            screens(Path('.work/interior',room+'.bin'),'--rebake' in sys.argv)
