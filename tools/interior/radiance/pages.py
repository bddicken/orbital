"""Surface lighting maps for flat panels and curved pressure linings."""
import ctypes as ct
import os
from time import perf_counter
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from . import emitters, library
from .charts import islands, layout
from .spherical import Shell
from .linings import Sheets


def sample(p,f,reflectance,lights,lit,chart,width,height,boxes,preview=False,isolated=False,indirect_rays=19):
    lib = library()
    lib.illuminate_patches.argtypes = [ct.c_int]*3+[ct.c_void_p]*5+[ct.c_int]+[ct.c_void_p]*2+[
        ct.c_int,ct.c_void_p,ct.c_int,ct.c_int,ct.c_int,ct.c_int]
    lib.illuminate_patches.restype = ct.c_int
    result = np.zeros((height,width,3),np.float32)
    lamps = emitters(lights)
    def address(a,dtype=np.float32):
        if a.dtype!=dtype or not a.flags.c_contiguous:
            raise ValueError('Bad data layout for surface lighting')
        return a.ctypes.data
    threads = max(1,int(os.environ.get('CABIN_THREADS',min(6,os.cpu_count() or 2))))
    status = lib.illuminate_patches(len(p),len(f),len(lamps),
        address(p),address(f,np.int32),address(reflectance),address(lamps),address(lit),
        len(chart),address(chart),address(boxes,np.int32),width,address(result),threads,
        7 if preview else indirect_rays, 3 if preview else 8,int(isolated))
    if status or not np.isfinite(result).all():
        raise RuntimeError('Cabin texture generation failed')
    return result


def filter_samples(result,rect,fields,pad):
    # Never blur a nearby unrelated face into this one. Indirect lighting
    # changes more slowly than the shadow from a thin cable or latch.
    atlas = np.zeros(result.shape[:2],np.uint8)
    for (x,y,w,h),axes in zip(rect,fields):
        patch = result[y:y+h,x:x+w]
        resolution = np.linalg.norm(axes[1:3],axis=1).mean()
        blur = min(4., max(1.1,.011/resolution))
        direct = gaussian_filter(patch[:,:,0],.744,mode='nearest',truncate=2.9)
        indirect = gaussian_filter(patch[:,:,1],blur,mode='nearest',truncate=2.)
        # Restore a little high-frequency near-field contact lost in
        # the low-pass indirect estimate. Leave the direct term intact.
        vis = gaussian_filter(patch[:,:,2],.72,mode='nearest')
        broad = gaussian_filter(patch[:,:,2],blur,mode='nearest',truncate=2.)
        indirect *= np.clip((.184+vis)/(.184+broad),.57,1.31)
        output = np.rint(127.5*np.sqrt(np.minimum(direct+indirect,4))).astype(np.uint8)
        atlas[y-pad:y+h+pad,x-pad:x+w+pad] = np.pad(output,pad,mode='edge')
    return atlas


def prepare(path,scene,base,f,reflectance,lamps,motion,preview=False,casting=None,local_count=None,isolated=False,shell=None,sheets=None,indirect_rays=19):
    start = perf_counter()
    solid = f if casting is None else casting
    eligible = np.any(reflectance>0,axis=1)
    linings = [Shell(base.p,base.n,f,**shell)] if shell else []
    if sheets is not None:
        linings.append(Sheets(base.p,base.n,f,sheets))
    for lining in linings:
        eligible[lining.vertices] = False
    views = motion.views() if motion else ()
    charts = islands(scene,base.p,base.n,f,eligible,views)
    fixed,paired = motion.partition(charts) if motion else (charts,None)
    maximum = 2048 if preview else 3328
    # A densely fitted research bay has thousands of small movable
    # parts. Reserve space for them before filling the page with walls.
    # Keep even the largest room at one 4096² R8 texture or smaller.
    dense = not preview and paired is not None and len(paired)>2500
    # The page table for instrument lights addresses 4096 rows at most.
    # Leave space below the panels for curved walls and their padding.
    extra = 0
    if linings:
        extra = sum(lining.height(base.p,4096 if dense else 3072,3) for lining in linings)
        if paired is not None and not preview:
            maximum = 3840
    poses = motion.poses if motion else 2
    moving_layout = None
    if poses>2 and len(paired):
        # Leave one matching strip per hinge angle. Reserve the curved
        # lining and the complete sweep before packing the static charts.
        extra = sum(lining.height(base.p,4096,3) for lining in linings)
        moving_layout = layout(paired,width=4096//poses,max_height=768)
        width,height,fields,boxes,uv,pad = layout(fixed,width=4096,max_height=4096-extra-moving_layout[1])
    elif dense:
        width,height,fields,boxes,uv,pad = layout(fixed,width=4096,max_height=2752-extra)
    else:
        width,height,fields,boxes,uv,pad = layout(fixed,maximum)
    if linings and not dense and not preview and (paired is None or not len(paired)):
        # A room with many small sleeves may need the full width of the
        # largest page, with the panels fitted above its curved strips.
        if height+sum(lining.height(base.p,width,pad) for lining in linings) > 4096:
            extra = sum(lining.height(base.p,4096,pad) for lining in linings)
            width,height,fields,boxes,uv,pad = layout(fixed,width=4096,max_height=4096-extra)
    coords = np.zeros((len(base.p),2),np.float32)
    mask = np.zeros(len(f),np.uint8)
    coords[fixed.vertex] = uv
    mask[fixed.face] = 1

    def render(state,frame,rect,w,h):
        sources = lamps if state is base else motion.sources
        faces = solid if state is base else motion.casting
        result = sample(state.p,faces,reflectance,sources,state.light,frame,w,h,rect,preview,isolated,indirect_rays)
        return filter_samples(result,rect,frame,pad)

    if motion and (motion.part<0).any():
        # The inboard hatch self-shadows during transfer. Keep it off
        # the adjacent tunnel wall and out of the ordinary probe volume.
        transfer = np.zeros(len(fixed), bool)
        transfer[fixed.idx] = motion.part[fixed.vertex]<0
        atlas = np.zeros((height,width),np.uint8)
        for state,chosen in [(base,~transfer),(motion.opened,transfer)]:
            if chosen.any():
                atlas |= render(state,fields[chosen],boxes[chosen],width,height)
    else:
        atlas = render(base,fields,boxes,width,height)
    print('  mapped',path.stem,round(perf_counter()-start,2),'s',flush=True)
    if paired is not None and len(paired):
        # Park pairs below the fixed atlas. Each open patch is exactly
        # half the texture width to the right of the same closed patch.
        # One UV and a single sampler suffice for either pose and the
        # interpolation never crosses another piece of hardware.
        limit = 3072 if preview and poses==2 else 4096-extra
        w,h,initial,cells,local,border = moving_layout or layout(paired,width=width//poses,max_height=limit-height)
        if border!=pad or poses*w!=width or h+height>limit:
            raise ValueError('Moving surface atlas exceeds its bounds')
        final,insert = motion.directions(initial)
        halves = []
        for a,b,axes in [(base,motion.opened,initial),(motion.opened,motion.extended,final)]:
            half = np.zeros((h,w),np.uint8)
            for state,chosen in [(a,~insert),(b,insert)]:
                if chosen.any():
                    half |= render(state,axes[chosen],cells[chosen],w,h)
            halves.append(half)
        # Reverse the second half so the endpoint stays at u + 0.5.
        # The instrument and work light pages still use these two poses.
        strips = [halves[0]]
        for i in range(1,poses-1):
            fraction = i/(poses-1)
            frame,_ = motion.directions(initial,fraction)
            strips.append(render(motion.intermediate(fraction),frame,cells,w,h))
        strips.append(halves[1])
        strips[poses//2:] = reversed(strips[poses//2:])
        atlas = np.vstack([atlas,np.hstack(strips)])
        coords[fixed.vertex,1] *= height/(height+h)
        coords[paired.vertex,0] = local[:,0]/poses
        coords[paired.vertex,1] = (height+local[:,1]*h)/(height+h)
        mask[paired.face] = 2
        print('  paired',len(paired),'of which',insert.sum(),'on inserts, total',
              atlas.shape,round(perf_counter()-start,2),'s',flush=True)

    for lining in linings:
        def trace(fields,cells,w,h):
            return sample(base.p,solid,reflectance,lamps,base.light,fields,w,h,cells,preview,isolated,indirect_rays)
        values,rect,steps = lining.sample(base.p,coords,width,pad,trace)
        row = filter_samples(values,rect,steps,pad)
        old = len(atlas)
        atlas = np.vstack((atlas,row))
        if len(atlas)>4096:
            raise ValueError('Curved lighting exceeds atlas height')
        lining.place(coords,width,old,len(atlas))
        mask[lining.faces] = 3

    # Triangles around a fillet can share a vertex with a planar face.
    # The exporter gives them a private unmapped copy of the vertex.
    coords[:local_count].tofile(path.with_suffix('.uv'))
    mask.tofile(path.with_suffix('.faces'))
    Image.fromarray(atlas).save(path.with_suffix('.illumination.webp'),lossless=True,quality=80,method=5)
    print('  filtered',path.stem,round(perf_counter()-start,2),'s',flush=True)
