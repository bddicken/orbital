"""Periodic height fields for the cut panels of the cabin uniform.

Two small shared tiles. Red and green hold fabric slopes, blue holds
relative thread colour and occlusion. A tile represents 79.2 mm of
unstrained fabric. The atlas UVs of each garment supply its grain.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image


def samples(seed):
    n=1024
    rng=np.random.default_rng(seed)
    y,x=(np.indices((n,n),dtype='f')+.5)/n
    def irregularity(radius):
        z=gaussian_filter(rng.standard_normal(x.shape,dtype='f'),radius,mode='wrap')
        return z/z.std()
    # A little variation in the lay of a thread, shared across both axes.
    x+=.00033*irregularity(24)+.000081*irregularity(3.1)
    y+=.00037*irregularity(20)+.000082*irregularity(3.)
    return x,y,irregularity


def pique():
    x,y,noise=samples(2463)
    # Pairs of loop legs. Every other wale tucks two courses together.
    # The next tuck is offset by half a repeat on the adjacent wale.
    u,v=x*72,y*92
    row=np.cos(np.pi*u)
    tuck=.5+.5*row*np.cos(np.pi*v)
    s=np.sin(2*np.pi*v+.44*np.sin(np.pi*v)*row)
    legs=.5+.5*np.cos(2*np.pi*(2*u-.159*s*np.sin(2*np.pi*u)))
    neck=.5+.5*np.cos(2*np.pi*v+np.pi*np.sin(2*np.pi*u)*.24)
    cotton=.062*noise(1.43)+.029*noise(.27)
    h=(.46*legs+.092*neck+.31*tuck+.074*noise(5)+cotton)
    tone=.55*(h-.43)+.159*(tuck-.5)+.05*noise(18)+.034*noise(78)
    return h,tone


def ripstop():
    x,y,noise=samples(471)
    u,v=x*196,y*196
    over=np.sin(np.pi*u)*np.sin(np.pi*v)
    warp=np.sin(np.pi*u)**2
    weft=np.sin(np.pi*v)**2
    def binder(k):
        # Doubled threads bound a tear to a single square.
        d=(k+7)%14-7
        return np.exp(-np.square(d/.936))
    cage=binder(u)+binder(v)
    h=.14*(warp+weft+(warp-weft)*over)+.25*cage+.053*noise(.89)
    return h,.71*(h-.202)+.044*noise(4)+.036*noise(34)


def tile(out,make):
    height,tone=make()
    slope=lambda i:(np.roll(height,1,i)-np.roll(height,-1,i))*.5
    data=np.stack([slope(1)*2.2,-slope(0)*2.2,tone*1.94],axis=2)
    data-=np.mean(data,axis=(0,1))
    p=(128.+data*129.).round().clip(0,255).astype(np.uint8)
    image=Image.fromarray(p).resize((512,512),Image.Resampling.LANCZOS)
    image.save(out/(make.__name__+'.webp'),quality=94,method=5)


def textiles():
    out=Path('public/models/crew')
    out.mkdir(parents=True,exist_ok=True)
    for make in (pique,ripstop):
        tile(out,make)


if __name__=='__main__':
    textiles()
