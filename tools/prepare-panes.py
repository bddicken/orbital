"""Build a packed scratch-pane micro-surface at 0.6 mm per texel.
The patterns are synthetic. All three channels are linear data.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom, map_coordinates

n=1536
rng=np.random.default_rng(73314)
y,x=np.mgrid[:n,:n].astype(np.float32)
def cloud(cells):
    return zoom(rng.normal(size=(cells,cells)).astype(np.float32),n/cells,order=3,mode='wrap')

# Uneven film with the arcs left by a soft wipe across the glass.
film=.25+.072*cloud(7)+.043*cloud(36)+.016*cloud(257)
for k in range(11):
    cx,cy=rng.uniform(-.45,1.45,2)*n
    r=np.hypot(x-cx,y-cy)
    a=np.arctan2(y-cy,x-cx)
    radius=rng.uniform(.18,.84)*n
    delta=np.angle(np.exp(1j*(a-np.arctan2(n*.5-cy,n*.5-cx)+rng.normal(0,.44))))
    width=rng.uniform(52,156)
    stroke=np.exp(-.5*((r-radius)/width)**2-(delta/.63)**4)
    fuzz=r+3*cloud(3)
    profile=map_coordinates(rng.normal(size=n*3).astype(np.float32),[fuzz*.61],order=1,mode='wrap')
    film=film*(1-.46*stroke)+stroke*(.12+.08*profile+.018*np.sin(fuzz*.14))
grain=cloud(646)
film+=.025*grain

# Minute lint, short hairlines and specks on the replaceable surface.
dust=np.zeros((n,n),np.float32)
for density,w,brightness in [(2530,.53,.41),(531,1,.65),(58,1.91,.47)]:
    plane=np.zeros_like(dust)
    a,b=rng.integers(n,size=(2,density))
    plane[a,b]=rng.uniform(.2,1,density)
    dust+=gaussian_filter(plane,w)*w**2*brightness*6
canvas=Image.new('L',(n*2,n*2))
g=ImageDraw.Draw(canvas)
for _ in range(190):
    a,b=rng.integers(n*2,size=2)
    length=rng.exponential(13.)+2
    angle=rng.uniform(0,6.283)
    bend=rng.normal(0,.28)
    pts=[(a+length*t*np.cos(angle+bend*t),b+length*t*np.sin(angle+bend*t)) for t in np.arange(0,1.01,.16)]
    g.line(pts,fill=int(rng.uniform(68,255)),width=1)
dust+=np.array(canvas.resize((n,n),Image.Resampling.LANCZOS))/255
# Very low frequency, optically polished waviness.
slope=.5+.119*cloud(5)+.062*cloud(12)+.012*cloud(64)+.006*grain
packed=np.stack([film,dust,slope],axis=-1)
levels=np.asarray([46.,48.,64.])
packed=np.rint(packed*levels)/levels
path=Path('public/interior/pane.webp')
Image.fromarray(np.uint8(np.clip(packed*255+.5,0,255))).save(path,lossless=True,method=6)
print(path,path.stat().st_size,'bytes')

# The smaller round windows share a separate 512² patch at close to
# the same physical pitch. Keep their load independent of the Cupola.
path=path.parent/'optics'/'surface.webp'
path.parent.mkdir(exist_ok=True)
patch=packed[512:1024,512:1024]
Image.fromarray(np.uint8(np.clip(patch*255+.5,0,255))).save(path,lossless=True,method=6)
print(path,path.stat().st_size,'bytes')
