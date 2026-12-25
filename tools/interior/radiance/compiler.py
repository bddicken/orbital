"""Native offline light transport. No compiler or ray tracer ships with the client."""
import ctypes
import functools
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

source = Path(__file__).parent
cache = Path('.work/shading')
headers = cache / 'headers/embree4'


def include_files():
    """Fetch the pinned Embree 4.4 headers only on a clean build machine."""
    local = os.environ.get('EMBREE_INCLUDE')
    if local:
        return Path(local)
    headers.mkdir(parents=True, exist_ok=True)
    for leaf, digest in json.loads((source / 'headers.json').read_text()).items():
        file = headers / leaf
        if not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            path = 'kernels/' if leaf.endswith('.in') else 'include/embree4/'
            url = 'https://raw.githubusercontent.com/RenderKit/embree/v4.4.0/' + path + leaf
            data = subprocess.check_output(['curl', '--fail', '-sSL', '--retry', '3', url])
            if hashlib.sha256(data).hexdigest() != digest:
                raise RuntimeError('Unexpected Embree header ' + leaf)
            file.write_bytes(data)
    # Match the single-level CPU build used by the embreex wheels.
    config = (headers / 'rtcore_config.h.in').read_text()
    config = re.sub(r'^#cmakedefine01 (\w+)', r'#define \1 0', config, flags=re.M)
    config = re.sub(r'^#cmakedefine .*$', '', config, flags=re.M)
    tokens = {'MAJOR': '4', 'MINOR': '4', 'PATCH': '0', 'NOTE': '', 'NUMBER': '40400'}
    for name, value in tokens.items():
        config = config.replace('@EMBREE_VERSION_' + name + '@', value)
    config = config.replace('@EMBREE_MAX_INSTANCE_LEVEL_COUNT@', '1')
    (headers / 'rtcore_config.h').write_text(config)
    return headers.parent


def binary():
    if 'EMBREE_LIB' in os.environ:
        return Path(os.environ['EMBREE_LIB'])
    import embreex
    root = Path(embreex.__file__).parent
    for directory in [root / '.dylibs', root.parent / 'embreex.libs', root, Path('/usr/local/lib')]:
        for pattern in ['libembree4*.dylib', 'libembree4*.so*']:
            candidates = sorted(directory.glob(pattern))
            if candidates:
                return candidates[0]
    raise RuntimeError('Install embreex 4.4 or point EMBREE_LIB at libembree4')


@functools.lru_cache(maxsize=1)
def library():
    cache.mkdir(parents=True, exist_ok=True)
    files = list(source.glob('*.cpp')) + list(source.glob('*.hpp')) + [source / 'headers.json', Path(__file__)]
    digest = hashlib.blake2s(b''.join(f.read_bytes() for f in sorted(files))).hexdigest()[:16]
    output = cache / ('transport-' + digest + '.so')
    if not output.is_file():
        temporary = output.with_suffix('.' + str(os.getpid()) + '.tmp')
        cmd = [os.environ.get('CXX', 'c++'), '-O3', '-std=c++17', '-ffp-contract=fast',
               '-fPIC', '-shared', '-pthread', '-Wall', '-Wextra', '-I', str(include_files())]
        if sys.platform == 'darwin':
            cmd.extend(['-undefined', 'dynamic_lookup'])
        cmd.extend(str(f) for f in files if f.suffix == '.cpp')
        subprocess.run(cmd + ['-o', str(temporary)], check=True)
        temporary.replace(output)
    ctypes.CDLL(str(binary()), mode=ctypes.RTLD_GLOBAL)
    lib = ctypes.CDLL(str(output))
    if lib.version() != 4:
        raise RuntimeError('Embree 4 required')
    return lib
