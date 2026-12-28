"""Diffuse transport and occlusion sampled on the generated station interior."""
import ctypes as ct
import os
from pathlib import Path

import numpy as np

from .compiler import library


def key():
    root = Path(__file__).parent
    files = [p for p in root.iterdir() if p.suffix in ('.py', '.hpp', '.cpp', '.json')]
    return b''.join(p.read_bytes() for p in sorted(files))


def surfaces(path):
    parts, kinds = [], []
    with path.with_suffix('.rgb').open('rb') as f:
        while True:
            header = np.fromfile(f, np.int32, 2)
            if not len(header):
                break
            n, material = header
            rgb = np.fromfile(f, np.float32, n).reshape(-1, 3)
            # Diffuse reflectance of a marking includes its inks.
            if material == 1:
                rgb[:] = 0
            elif material == 2:
                rgb *= .55
            elif material == 3:
                rgb *= .62
            parts.append(rgb)
            kinds.append(np.full(len(rgb), material, np.uint8))
    return np.clip(np.concatenate(parts), 0, .846), np.concatenate(kinds)


def emitters(lights):
    empty = [0., 0., 0.]
    return np.ascontiguousarray([
        [l['at'], l.get('u', empty), l.get('v', empty), [c*l['power'] for c in l['rgb']]]
        for l in lights
    ], np.float32).reshape(-1, 4, 3)


def illuminate(p, n, f, albedo, lights, initial=None, subset=None, preview=False, isolated=False, fine=None, enclosed=False):
    lib = library()
    lib.solve.argtypes = [ct.c_int]*3 + [ct.c_void_p]*10 + [ct.c_int]*5
    lib.solve.restype = ct.c_int
    out = np.empty_like(p)
    access = np.zeros(len(p), np.float32)
    lamps = emitters(lights)
    def address(data, dtype=np.float32):
        if data is None:
            return None
        if data.dtype != dtype or not data.flags.c_contiguous:
            raise ValueError('Unexpected layout for light input')
        return data.ctypes.data
    if len(p)!=len(albedo) or len(n)!=len(p) or (initial is not None and len(initial)!=len(p)):
        raise ValueError('Reflectance, light and point arrays must match')
    if subset is not None:
        subset = np.ascontiguousarray(subset, np.uint8)
        if len(subset)!=len(p) or initial is None:
            raise ValueError('A partial update needs an existing light field')
    if fine is not None:
        fine = np.ascontiguousarray(fine, np.uint8)
        if len(fine)!=len(p):
            raise ValueError('Lining mask does not match the mesh')
    options = (6, 48, 5) if enclosed else (2, 24, 5)
    if preview:
        options = (1, 10, 2)
    threads = max(1, int(os.environ.get('CABIN_THREADS', min(6, os.cpu_count() or 2))))
    status = lib.solve(len(p), len(f), len(lamps), address(p), address(n), address(f,np.int32),
                       address(albedo), address(lamps), address(subset,np.uint8), address(fine,np.uint8), address(initial),
                       address(out), address(access), threads, *options, int(isolated))
    if status or not np.isfinite(out).all():
        raise RuntimeError('Cabin transport failed')
    return out, access


def lined(path, count=0):
    """Sheet addresses of the curved linings, padded with ordinary points."""
    source = path.with_suffix('.sheets')
    data = np.fromfile(source,np.float32).reshape(-1,3) if source.is_file() else np.zeros((0,3),np.float32)
    return np.concatenate((data,np.zeros((max(0,count-len(data)),3),np.float32)))


def read(path, with_casting=False):
    parts = []
    offset = 0
    with path.open('rb') as f:
        while f.tell() < path.stat().st_size:
            n, i = np.fromfile(f, np.int32, 2)
            positions = np.fromfile(f, np.float32, 3*n).reshape((-1,3))
            normals = np.fromfile(f, np.float32, 3*n).reshape((-1,3))
            faces = np.fromfile(f, np.int32, i).reshape((-1,3))+offset
            parts.append((positions,normals,faces))
            offset += n
    p,n,f = map(np.concatenate,zip(*parts))
    albedo, kinds = surfaces(path)
    if with_casting:
        # Lettering and stickers lie flat on a physical backing. Let
        # shadows fall on the lettering and the backing without sampling
        # a dark gap between the two layers at the label edge.
        casting = f[kinds[f[:,0]] != 2]
        return p,n,f,albedo,casting
    return p,n,f,albedo
