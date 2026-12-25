"""Cabin-only surface relief. Run with .work/venv/bin/python from project root.

Sources are CC0 textile and procedural surface data. A monochrome
signal is carried in luminance and two signed slopes use the chroma channels.
Mip filtering converges to the mean reflectance and an unperturbed normal.
"""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import subprocess
from zipfile import ZipFile

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

CACHE = Path('.work/shading/material')
DEST = Path('public/interior/surfaces')
N = 1024
linen = 'https://dl.polyhaven.org/file/ph-assets/Textures/png/1k/rough_linen/'
metal = 'https://ambientcg.com/get?file='


def source(file, url, digest):
    path = CACHE / file
    if not path.exists():
        subprocess.run(['curl','-fLSs','--retry','3',url,'-o',str(path)],check=True)
    if sha256(path.read_bytes()).hexdigest()!=digest:
        raise ValueError('Check material version at '+url)
    return path


def textile(kind, digest):
    name = 'rough_linen_'+kind+'_1k.png'
    return np.asarray(Image.open(source(name,linen+name,digest)),np.float32)


def material(name, digest):
    stem = name+'_1K-JPG'
    path = source(name+'.zip',metal+stem+'.zip',digest)
    with ZipFile(path) as archive:
        def read(kind):
            raw = archive.read(stem+'_'+kind+'.jpg')
            x = np.asarray(Image.open(BytesIO(raw)),np.float32)
            return x.mean(-1) if x.ndim==3 else x
        return read('Roughness'),read('Displacement')


def unit(x):
    return (x-x.mean())/max(.000001,x.std())


def blur(x, width):
    return gaussian_filter(x,width,mode='wrap')


def slopes(surface):
    return [(np.roll(surface,1,k)-np.roll(surface,-1,k))*.5 for k in (1,0)]


def enlarge(field):
    # Double the grid without a seam. The broad shapes keep their place,
    # and finer marks can then be drawn at the new pitch.
    y,x = np.indices((2*len(field),2*len(field)),np.float32)*.5
    return map_coordinates(field,[y,x],order=3,mode='grid-wrap')


def save(name, value, dx, dy, size=N, quality=88):
    # R-G and B-G survive the WebP RGB to YCbCr conversion. Film grain
    # stays in Y, which retains full resolution at grazing angles.
    g = 127.5+value*28.-.299*dx*46.-.114*dy*46.
    image = np.stack([g+dx*46.,g,g+dy*46.],axis=-1)
    pic = Image.fromarray(np.clip(image+.5,0,255).astype('uint8'))
    if size!=len(value):
        pic = pic.resize((size,size),Image.Resampling.LANCZOS)
    path = DEST/(name+'.webp')
    pic.save(path,quality=quality,method=5)
    print(name,size,path.stat().st_size//1024,'kiB')


def threads():
    ao = unit(textile('ao','3f9958470d582e5a5a8395acc68733984b8c045413755ef34a2e42da81e5a5b7'))
    yarn = unit(textile('diff','47444b9ef76fa32e0bfd20484fa63071336eba21e2e2bcb5e3957542bafaeaee').mean(-1))
    height = unit(textile('disp','78b56241190055fce94238d587bc71504b155c5785ace241b455b256166c24a2'))
    # Resolve the height modulation of individual crossings and the
    # occasional thick fibre without transferring the original dye.
    x,y = slopes(height+.22*ao)
    save('weave',unit(.51*ao+.37*yarn+.21*height),unit(x),unit(y),quality=89)


def folds():
    rng = np.random.default_rng(911)
    def drift(x,y):
        return unit(blur(rng.standard_normal((N,N),dtype=np.float32),(y,x)))
    yy,xx = np.indices((N,N),np.float32)
    points = [yy+drift(34,58)*21+drift(17,9)*1.7,xx+drift(38,49)*16]
    def crease(width,length):
        folds = drift(width,length)
        ridge = np.exp(-1.36*(folds/.281)**2)
        shape = np.tanh(1.4*folds)+.69*ridge
        return map_coordinates(shape,points,order=3,mode='grid-wrap')
    surface = crease(25,83)*(.54+.18*drift(41,75))+crease(54,13)*.282+drift(12,6)*.055
    surface += drift(4,2)*.012+drift(93,47)*.63
    dx,dy = slopes(surface)
    # Phones keep the broad folds alone, on a compact grid.
    save('folds-small',unit(.77*surface+.25*drift(13,21)+.11*drift(2,3)),unit(dx),unit(dy),768,92)
    # Close up, worn cloth also has short, sharp crinkles between the
    # folds. They follow the same slack, and fade where it is pulled flat.
    slack = enlarge(.62+.38*np.tanh(drift(47,61)))
    broad = enlarge(surface)
    grain = lambda y,x:unit(blur(rng.standard_normal((2*N,2*N),dtype=np.float32),(y,x)))
    warp = [np.indices((2*N,2*N),np.float32)[k]+grain(19,23)*9 for k in (0,1)]
    def crinkle(y,x,width):
        line = np.exp(-(grain(y,x)/width)**2)
        return map_coordinates(line,warp,order=1,mode='grid-wrap')
    crinkles = crinkle(9,31,.16)*.62+crinkle(23,8,.15)*.55+crinkle(5,13,.19)*.24
    fine = broad+slack*(.21*unit(crinkles)+.018*grain(3,3))
    dx,dy = slopes(blur(fine,.7))
    save('folds',unit(.77*broad+.3*slack*unit(crinkles)+.09*grain(3,4)),
         np.clip(unit(dx),-2.6,2.6),np.clip(unit(dy),-2.6,2.6),1536,92)


def painted():
    rng = np.random.default_rng(1972)
    def grain():
        return rng.standard_normal((N,N),dtype=np.float32)
    # The enamel has shallow orange peel at a fraction of a millimetre
    # and sparse tiny pits. Peaks are smoother than the hollows.
    signal = grain()
    relief = .81*unit(blur(signal,1.11))+.28*unit(blur(grain(),3.2))+.24*signal
    relief -= 4.*blur((signal<-2.52).astype(np.float32),.65)
    dx,dy = slopes(relief)
    save('coat',unit(.76*relief+.42*grain()),unit(dx),unit(dy),512)


def metals():
    rough, height = material('Metal012','c4792207f133357c6a6bfb008f6192b8691268fb0a2ca95b45825ac797e5028f')
    wear, oxide = material('Metal050B','d94fbb425d524a963710081486eb4c9e7c4fb78e33dc8308793cee64531c6fb6')
    rng = np.random.default_rng(541)
    strokes = unit(blur(rng.standard_normal((N,N),dtype=np.float32),(.47,21)))
    layer = .51*unit(height)+strokes
    dx,dy = slopes(layer)
    save('alloy',unit(.69*strokes-.52*unit(rough)),unit(dx),unit(dy),768,87)
    # Matte fingerprints and shallow tool scuffs are common to the
    # oxide layer and painted handles. No repeating dirt decals.
    # Draw them on twice the grid of the source scans. A hairline mark is
    # a fraction of a millimetre wide next to the pilot's hand.
    M = 2*N
    scratches = np.zeros((M,M),np.float32)
    for _ in range(306):
        x,y = rng.random(2)*M
        angle = rng.random()*np.pi
        t = np.arange(6+int(rng.random()**2*140))
        u = np.rint(x+t*np.cos(angle)).astype(int)%M
        v = np.rint(y+t*np.sin(angle)).astype(int)%M
        scratches[v,u] = np.sin(t*np.pi/len(t))**.5*rng.uniform(.45,1.1)
    scratches = blur(scratches,.68)
    finish = enlarge(unit(blur(wear,1.18))*.51+unit(blur(oxide,3.5))*.39+unit(blur(rough,4.8))*.23)
    finish += .055*unit(blur(rng.standard_normal((M,M),dtype=np.float32),1.1))
    dx,dy = slopes(.035*finish-scratches)
    save('wear',unit(-finish-5.*scratches),np.clip(dx*34,-2,2),np.clip(dy*34,-2,2),1536,91)


def polymer():
    # Two versions of the same molded surface let us separate shallow
    # scuffing from the fine tooth without transferring any pigment.
    clean,h=material('Plastic012A','46503e4196d5ca0af96b15570ce2a89c3df3c450eeae642976f9446b9a43001d')
    rubbed,g=material('Plastic012B','749a0cb1d4f1d281c1a5eed71b06497023e72fbef5c46c6a67a0afa6e410eca3')
    dents=np.minimum(g-h,0.)
    rough=unit(.71*unit(clean)+.54*unit(blur(rubbed-clean,.82)))
    dx,dy=slopes(blur(h+.46*dents,.55))
    save('polymer',rough,unit(dx),unit(dy),quality=92)
    r,q=material('Plastic004','8a5e11250454b7c00ce1d813fb6742a3ea6b3450939d3ddeea819faf74c59ef1')
    # A softer, deeper stipple breaks up broad highlights on the grips.
    dx,dy=slopes(blur(q,1.17))
    save('stipple',unit(blur(r,.968)),unit(dx),unit(dy),768,89)


if __name__=='__main__':
    CACHE.mkdir(parents=True,exist_ok=True)
    DEST.mkdir(parents=True,exist_ok=True)
    threads()
    painted()
    metals()
    folds()
    polymer()
