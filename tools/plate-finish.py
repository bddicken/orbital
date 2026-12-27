"""Detail maps for the exterior shields. Units are metres within a nominal panel.
Red stores relief, green stores albedo variation, blue stores surface roughness.
The dedicated repeating grain map is in the station object's rest frame.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

output = Path(".work" if "--stage" in sys.argv else "public/models")
output.mkdir(exist_ok=True, parents=True)
N = 1024
rng = np.random.default_rng(19981204)
uv = ((np.arange(N) + .5) / N - .5).astype("f")
x, y = np.meshgrid(uv*1.135, uv*1.364)
u, v = np.meshgrid(uv, uv)
ax, ay = np.abs(x), np.abs(y)


def smooth(a,b,p):
    w = np.clip((p-a)/(b-a),0,1)
    return w*w*(3-2*w)


def line(value,width):
    return np.exp(-np.square(value/width))


def rough(rows,cols=None):
    field = rng.normal(size=(rows, cols or rows)).astype("f")
    return zoom(field, (N/rows, N/(cols or rows)), mode="grid-wrap", order=3, grid_mode=True)


def round_rect(w,h,r):
    a, b = ax-w+r,ay-h+r
    return np.hypot(np.maximum(0,a),np.maximum(0,b))+np.minimum(np.maximum(a,b),0)-r


def compose(height,shade,roughness):
    return np.round(np.clip(np.stack([height,shade,roughness], -1),0,1)*255).astype("uint8")


def shield(kind):
    perimeter = round_rect(.5605,.673,.024)
    edge = 1-smooth(-.006,.001,perimeter)
    lip = line(perimeter+.007,.0031)
    recess = line(perimeter-.006,.004)
    stain=rough(7)*.024+rough(22,20)*.013
    dusty=rough(77,61)*.018+rough(143)*.015
    height=.057+.257*edge+.041*lip
    shade=.22+.508*edge+.101*lip-.064*recess+stain
    grain=.632+dusty+stain*1.32
    if kind==0:
        # Four triangular stamped lobes separated by a crossed stiffening rib.
        edge_lobe=round_rect(.487,.597,.038)
        diag=(ax*1.201-ay)*.64
        a=edge_lobe+.008
        b=.029-np.abs(diag)
        d=np.hypot(np.maximum(0,a+.032),np.maximum(0,b+.032))+np.minimum(np.maximum(a,b)+.032,0)-.032
        raised=1-smooth(-.01,.006,d)
        height+=.478*raised+.11*line(d+.012,.011)+.044*line(edge_lobe-.028,.005)
        shade+=.059*raised-.125*line(d,.006)+.087*line(d+.01,.009)-.073*line(edge_lobe-.023,.005)
        grain-=.085*raised
        sockets=[(.478,.623,.019),(.413,.623,.009),(.0,.518,.007)]
        for s in [-1,1]:
            shading=(1-smooth(.006,.014,np.hypot(x-s*.16,y-.56)))*.084
            shade-=shading
    if kind==1:
        # Dense paired rivets and narrow cover strips on the Japanese laboratory.
        groove=round_rect(.532,.648,.013)
        height+=.105*(1-smooth(-.003,.003,groove))
        shade+=.034*(1-smooth(-.003,.003,groove))-.26*line(groove,.0016)
        distance=np.hypot(ax-.506,np.mod(y+.025,.05)-.025)
        distance=np.minimum(distance,np.hypot(ay-.62,np.mod(x+.025,.05)-.025))
        height-=.051*line(distance,.0049)
        shade-=.34*line(distance,.0033)
        sockets=[(.366,.213,.014),(.334,.213,.011),(.366,.245,.011),(.398,.213,.011),(.366,.181,.011),(.479,.585,.01)]
        # Long, shallow horizontal reinforcement flutes.
        plate=round_rect(.492,.579,.031)
        ht=.48+.46*np.sin(258*x+.47)
        height+=.016*ht*(1-smooth(-.005,.005,plate))
        shade+=.023*ht
    if kind==2:
        lip2=round_rect(.486,.594,.048)
        border=line(lip2+.022,.012)
        height+=.181*(1-smooth(-.023,-.007,lip2))+.203*border
        shade+=.063*border-.08*line(lip2,.005)
        sockets=[(.503,.598,.022),(.461,.598,.012),(.503,.554,.012),(.413,.477,.016),(.34,.477,.012),(.413,.411,.012)]
        for s in [-1,1]:
            row=np.hypot(np.mod(x+.017,.034)-.017,y-s*.638)
            height+=.067*line(row,.004)
            shade-=.177*line(row,.003)
    for cx,cy,r in sockets:
        a,b=ax-cx,ay-cy
        d=np.hypot(a,b)
        washer=1-smooth(r-.0016,r+.0005,d)
        bolt=1-smooth(r*.63,r*.74,d)
        hexagon=np.maximum(np.abs(a),np.abs(a)*.5+np.abs(b)*.86603)
        hole=1-smooth(.287*r,.382*r,hexagon)
        height+=.129*washer+.166*bolt-.214*hole
        shade+=.146*washer-.224*bolt-.132*line(d-r,.0017)-.373*hole
        grain-=.291*washer
        shade-=(.103+stain)*line(d-r,.0064)
    height+=.012*rough(13)*edge
    # Feather the seams into the gutters between texture tiles.
    return compose(height, shade, grain)


def quilt():
    # Thermal blanket in a sewn cover. Broad slack in the centre, short
    # tapered folds under tension at the edges and two rows of thread.
    large=rough(7,5)
    crease=rough(17,12)
    small=rough(55,31)
    ripple=rough(65,70)
    fold_rng=np.random.default_rng(110334)
    folds=np.zeros_like(u)
    pinch=np.zeros_like(u)
    for i in range(68):
        if i<44:
            # The long pleats run away from a tie on the hem.
            sign=-1 if i%2 else 1
            t0=fold_rng.uniform(-.44,.44)
            if i%4<2:
                x0,y0=sign*.477,t0
            else:
                x0,y0=t0,sign*.477
            a=np.arctan2(-y0,-x0)+fold_rng.uniform(-.92,.92)
            l=fold_rng.uniform(.086,.390)
        else:
            # Softer folding across the free span between restraints.
            x0,y0=fold_rng.uniform(-.43,.43,2)
            a=fold_rng.uniform(-np.pi,np.pi)
            l=fold_rng.uniform(.085,.56)
        w=fold_rng.uniform(.004,.018)
        t=((u-x0)*np.cos(a)+(v-y0)*np.sin(a))/l
        cross=(v-y0)*np.cos(a)-(u-x0)*np.sin(a)
        arc=fold_rng.uniform(-.047,.047)*t*(1-t)
        taper=smooth(-.075,.162,t)*(1-smooth(.17,1,t))
        r=(cross+arc+.0013*crease+.00035*small)/w
        gather=line(r,.78)-.53*line(r-1.42,1.29)
        folds+=taper*gather*fold_rng.uniform(.04,.161)
        pinch+=taper*line(r-1.04,.84)
    # The padded panel, inset tape and thread never bleed into the
    # neighboring shield tile. Match both edges when mirrored or tiled.
    k=round_rect(.537,.648,.018)+.00114*crease+.00041*small
    distance=np.minimum(.5-np.abs(u),.5-np.abs(v))
    rim=line(k,.01)
    seam=line(k+.0065,.00168)+line(k-.0065,.00168)
    thread=seam*smooth(-.53,.21,np.sin(1087*(x+y)))
    slack=(1-smooth(-.029,.002,k))*(.08*large+.028*crease+.009*small+.004*ripple+folds)
    height=.438+slack+.157*rim-.112*line(k-.014,.004)-.044*seam+.058*thread
    shade=.725+.187*slack-.043*pinch+.026*rim-.139*line(k-.014,.0038)-.069*seam+.127*thread
    weight=smooth(.001,.014,distance)
    return compose(.318+(height-.318)*weight,.56+(shade-.56)*weight,.757+.029*crease-.053*rim)


panels=np.vstack([np.hstack([shield(0),shield(1)]),np.hstack([shield(2),quilt()])])
Image.fromarray(panels).save(output/"plates.webp",lossless=True,method=5)
# The grain has a different scale and phase from the repeating panels.
age=.42*rough(6)+.25*rough(14)+.14*rough(50)+.09*rough(100)+.05*rough(360)
striae=.32*rough(520,11)+.21*rough(71,14)+.22*rough(976,39)+.124*rough(31,111)
fine=.27*rough(481)+.185*rough(1024)+.087*rough(198)
# These are three independent fields, not a color image. Chroma
# subsampling would copy the tool marks into both the slow weathering
# pattern and the isotropic grain on top of paint. Set the contrast
# after decoding and round the finer fields a little more coarsely.
grain=compose(.5+.282*age,.5+.313*striae,.5+.263*fine)
step=np.array([2,4,5],dtype="f")
grain=128+np.rint((grain.astype("f")-128)/step)*step
Image.fromarray(np.clip(grain,0,255).astype("uint8")).save(output/"grain.webp",lossless=True,method=5)
