"""Read the smallest overview in land-area ESA WorldCover S2 RGBNIR COGs.
No credentials or cloud GIS account are needed. Work in geographic degrees.
"""
from concurrent.futures import ThreadPoolExecutor
import argparse
import json
import math
from pathlib import Path
import subprocess
import numpy as np
import tifffile
from PIL import Image
from scipy.ndimage import distance_transform_edt

TARGETS = json.loads(Path('src/flight/landmarks.json').read_text())
STORE = Path('.work/raw/worldcover')
OUTPUT = Path('public/earth/scenes')
BASE = 'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021'
WIDTH = 750


def tiles(target):
    left = math.floor(target['lon']) - 1
    bottom = math.floor(target['lat']) - 1
    for y in range(bottom+2, bottom-1, -1):
        for x in range(left,left+3):
            yield (y, x)


def block(coord):
    y,x=coord
    lat = ('N' if y>=0 else 'S')+f'{abs(y):02d}'
    lon = ('E' if x>=0 else 'W')+f'{abs(x):03d}'
    return lat+lon


def raw(coord):
    return STORE/(block(coord)+'.tif')


def fetch(coord):
    name=block(coord)
    path=raw(coord)
    if path.is_file() or path.with_suffix('.ocean').is_file():
        return
    url=f'{BASE}/{name[:3]}/ESA_WorldCover_10m_2021_v200_{name}_S2RGBNIR.tif'
    # The smallest overview is right after the image directories. The
    # original is typically hundreds of MB, so never accept a full reply.
    tmp=path.with_suffix('.part')
    length=4_050_000
    for tries in range(3):
        result=subprocess.run(['curl','-LsS','--max-time','78','--retry','1',
          '--max-filesize','8100000','-w','%{http_code}','-r',f'0-{length-1}',
          url,'-o',str(tmp)],stdout=subprocess.PIPE,text=True)
        status=result.stdout.strip()
        if status=='404':
            tmp.unlink(missing_ok=True)
            path.with_suffix('.ocean').touch()
            print(name,'ocean',flush=True)
            return
        if status!='206' or result.returncode:
            print(name,'retry',status,flush=True)
            continue
        with tifffile.TiffFile(tmp) as image:
            page=image.pages[-1]
            assert page.shape==(WIDTH,WIDTH,4),page.shape
            need=page.dataoffsets[0]+page.databytecounts[0]
            if tmp.stat().st_size<need:
                length=need
                continue
            page.asarray()
        with tmp.open('ab') as handle:
            handle.truncate(need)
        tmp.replace(path)
        print(name,need,flush=True)
        return
    raise RuntimeError('WorldCover unavailable '+name)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--fetch-only',action='store_true')
    parser.add_argument('--offline',action='store_true')
    parser.add_argument('ids',nargs='*')
    args=parser.parse_args()
    STORE.mkdir(parents=True,exist_ok=True)
    OUTPUT.mkdir(parents=True,exist_ok=True)
    scenes=[t for t in TARGETS if not args.ids or t['id'] in args.ids]
    if not args.offline:
        requests=list(dict.fromkeys(c for t in scenes for c in tiles(t)))
        print(len(requests),'areas',flush=True)
        with ThreadPoolExecutor(max_workers=3) as work:
            list(work.map(fetch,requests))
    if not args.fetch_only:
        for t in scenes:
            prepare(t)


def samples(coord):
    path=raw(coord)
    if path.with_suffix('.ocean').exists():
        return np.zeros((WIDTH,WIDTH,4),np.uint16)
    with tifffile.TiffFile(path) as tile:
        return tile.pages[-1].asarray()


def prepare(target):
    key=target['id']
    data=[samples(c) for c in tiles(target)]
    rgba=np.vstack([np.hstack(data[i:i+3]) for i in range(0,9,3)])
    bands=rgba.astype(np.float32)*.0001
    r,g,b,nir=np.moveaxis(bands,-1,0)
    valid=(nir+r+g+b)>.00035
    ndvi=(nir-r)/(nir+r+.00001)
    # Green and near infrared help keep water glints off dark cropland.
    ndwi=(g-nir)/(g+nir+.00001)
    water=(ndwi>.06)&(nir<.123)&(b>r*.68)
    snow=(g>.42)&(b>.39)&(ndvi<.19)
    # Replace isolated invalid black observations with their nearest
    # neighbors. Ease back to Blue Marble around larger acquisition gaps.
    if not valid.any():
        raise ValueError('No valid imagery for '+key)
    if not valid.all():
        d,indices=distance_transform_edt(~valid,return_indices=True)
        fill=(d>0)&(d<3)
        bands[fill]=bands[tuple(index[fill] for index in indices)]
        water[fill]=water[tuple(index[fill] for index in indices)]
        valid[fill]=True
        del d,indices
    rgb=bands[:,:,:3]
    # Correct the annual median's residual haze, retaining the shadows
    # and brightness differences within a slope. Encode for terrain().
    green=np.clip((ndvi-.26)*2.8,0,1)
    rgb[:,:,0]=np.maximum(0,r-.005)*(1.-green*.14)
    rgb[:,:,1]=np.maximum(0,g-.006)*(1.+green*.21)
    rgb[:,:,2]=np.maximum(0,b-.009)*(1.-green*.16)
    rgb[water]*=[.36,.78,1.02]
    rgb=np.clip(rgb,0,.94)**(1/2.05)
    # In a glaciated area discount the most reflective outliers of the
    # yearly composite to leave room for GFS-driven seasonal snow.
    rgb[snow]=np.minimum(rgb[snow],.85)
    image=np.empty(rgba.shape,np.uint8)
    image[:,:,:3]=np.rint(rgb*255).astype(np.uint8)
    # The data footprint is blocky at sea. A signed mask merges its
    # margins with the global mosaic and identifies water independently
    # from reflectance. Keep all alpha values well above zero to preserve
    # precision when a browser decodes via a premultiplied surface.
    if valid.all():
        weight=1
    else:
        weight=np.clip(distance_transform_edt(valid).astype(np.float32)/62,0,1)
        weight=weight*weight*(3-2*weight)
    image[:,:,3]=np.rint(160+np.where(water,-95,95)*weight).astype(np.uint8)
    dest=OUTPUT/(key+'.webp')
    Image.fromarray(image).save(dest,quality=88,method=5)
    print(key,round(valid.mean(),3),round(water.mean(),3),dest.stat().st_size,flush=True)


if __name__=='__main__':
    main()
