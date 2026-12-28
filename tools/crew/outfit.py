"""Clothing fitted in the same metric space as the cabin and the animation rig."""
import numpy as np
from scipy.spatial import cKDTree
from mesh import loft, merge, hem, boundary
from workwear import workwear

POLO = 'clothes/namuhekam_male_polo_shirt'
CARGO = 'clothes/cortu_cargo_pants'


def smooth(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)


def uncovered(model, rig):
    # Export only the head, neck in the collar, arms, and hands.
    base = model.base
    x,y,z = base.points[base.faces].mean(axis=1).T
    x = abs(x)
    h = model.heads['neck01'][1]
    reach = model.heads['upperarm01.L'][0]
    face = (x<reach*.73) & ((y>h-.108) | ((y>h-.176) & (x<.068) & (z>.11)))
    arms = (x>reach+.033) & (y>-.009) & (y<h-.134)
    arms &= (x + (.44-y)*.61 > reach+.052)
    result = rig.bind(base.masked(face | arms))
    return result.subdivide()


def folds(t, width=.014):
    """One tension ridge with a pair of shallow compression troughs."""
    f = (t/width)**2
    return (1-1.8*f)*np.exp(-f)


def follow_waist(top, pants, centre):
    # Let each part of the hem follow the cloth directly under it, also
    # when the wearer draws one knee to the chest. Only a narrow band
    # shares the underlying binding. The loose shirt above keeps its own
    # folds, with room for the 4 mm return behind the lower edge.
    rows = np.nonzero(top.points[:,1]<.15)[0]
    p = top.points[rows].copy()
    normal = p - [0,0,centre]
    normal[:,1] = 0
    normal[:,2] *= 1.55
    normal /= np.linalg.norm(normal,axis=1,keepdims=True)
    d,j = cKDTree(pants.points).query(p,k=16)
    w = np.exp(-(d/.032)**2)
    w /= w.sum(axis=1,keepdims=True)
    join = smooth((.15-p[:,1])/.073)
    inner = np.einsum('ni,nij->nj',w,pants.weights[j])
    top.weights[rows] += join[:,None]*(inner-top.weights[rows])
    gap = ((p[:,None]-pants.points[j])*normal[:,None]).sum(axis=2).min(axis=1)
    top.points[rows] += (join*np.maximum(0,.018-gap))[:,None]*normal


def top(model, rig, pants, tucked=False):
    base = model.fit(POLO)
    # Replace the separate floating hem, which intersects bent trousers.
    g = rig.bind(base.masked(base.uv[:,:,0].mean(axis=1)<.8905)).subdivide()
    # A curved hem with gentle tension across the hips. Keep the loose
    # bottom of the shirt off the thighs even during a close tuck.
    x,y,z = g.points.T
    spread = smooth((.197-y)/.18)
    x *= 1+.043*spread
    z += (z-.077)*.051*spread
    y += .008*spread*np.sin(x*16+z*8)-.026*smooth((.111-y)/.11)
    phase = np.arctan2(x,z-.081)
    soft = np.sin(20*y+phase*3)*np.cos(3*phase-7*y)
    offset = .0032*soft + .0011*np.sin(17*phase+4*y)
    for i in range(4):
        offset += (.003+.002*np.cos(3*phase+i))*folds(
            y-.032-.047*i+.016*np.sin(phase*2+i)+x*.117*np.cos(phase+i),.018)
    offset *= smooth((.35-y)/.13)*smooth((y+.013)/.038)
    offset += .0025*folds(.417-y-.13*np.cos(phase*2.2),.013)*smooth((abs(x)-.03)/.058)
    g.points += g.normals()*offset[:,None]
    if tucked:
        tuck(g,pants)
    else:
        follow_waist(g,pants,model.heads["upperleg01.L"][2])
        hem(g,lambda pts:pts[:,1]<.054,[(1.4,-.7),(3.5,1),(4.4,7)])
    hem(g,lambda pts:(np.abs(pts[:,0])>.18)&(pts[:,1]>.18),[(1.1,-.8),(2.8,.8),(3.7,6)])
    return g


def trousers(model, rig, rows=2):
    base = model.fit(CARGO)
    # The last 5 cm of both legs were mapped to a line in the source.
    # Spread the last two courses over the cloth below the pockets, with
    # the existing rows of stitching just inside the rolled edge.
    a = base.faces
    b = np.roll(a,-1,axis=1)
    collapsed = np.all(base.uv==np.roll(base.uv,-1,axis=1),axis=2)
    i,j = a[collapsed],b[collapsed]
    lower = base.points[i,1]<base.points[j,1]
    shift = np.zeros(len(base.points))
    shift[np.where(lower,j,i)] = .046
    shift[np.where(lower,i,j)] = .006
    base.uv[:,:,1] -= shift[a]
    g = rig.bind(base).subdivide(3)
    x,y,z = g.points.T
    scale = float(-model.heads['foot.L'][1]/.877)
    # Hem the pant legs just above the malleolus and let the fabric bunch.
    y += scale*.067*smooth((-y/scale-.648)/.23)
    close = smooth((y/scale+.042)/.11)
    x *= 1-.036*close
    z -= .053*(z-.076)*close
    azimuth = np.arctan2(abs(x)-(.114-.096*y),z-.087)
    a = azimuth
    s = np.sign(x)
    t = -y/scale
    d = .00227*np.cos(7*a+6*t+.41*s)+.0016*np.sin(11*a-4*t)
    for i in range(5):
        d += (.0058+.0025*np.cos(a*2+i)) * folds(t-.333-.045*i+.039*np.sin(1.47*a+.54*i+s),.017)
    for i in range(4):
        d += (.0062+.0027*np.cos(3*a+i+s)) * folds(t-.701-.04*i+.021*np.sin(2*a+.92*i+s),.015)
    d += .0043*folds(t-.083-.06*np.cos(2*a+s),.021)
    d += .005*folds(t-.16+.072*np.sin(a-.2),.027)
    g.points += g.normals()*(d*smooth((t+.026)/.122))[:,None]
    # The garment bends with the shin, not with the foot.
    for side in 'LR':
        k = rig.index['foot'+side]
        g.weights[:,rig.index['knee'+side]] += g.weights[:,k]
        g.weights[:,k] = 0
    hem(g,lambda pts:pts[:,1]<-.62*scale,[(1.5,-.8),(3.1,.7),(3.8,5.5)])
    return workwear(g,rows)


def tuck(shirt,pants):
    """Seat the flight polo just inside the waistband, with a little
    slack above it. Fit both garments in the same polar coordinates.
    """
    def waist(p):
        return p[:,1]>.045
    def angle(p):
        return np.arctan2(p[:,0],p[:,2]-.091)
    belt = boundary(pants,waist)[1]
    tail = boundary(shirt,lambda p:p[:,1]<.054)[1]
    rows = np.flatnonzero(shirt.points[:,1]<.25)
    points = shirt.points[rows]
    a = angle(points)
    def at(values):
        return np.column_stack([np.interp(a,angle(pants.points[belt]),v,period=2*np.pi)
                                for v in values[belt].T])
    rim = at(pants.points)
    height = np.interp(a,angle(shirt.points[tail]),shirt.points[tail,1],period=2*np.pi)
    points[:,1] += (rim[:,1]-.017-height)*smooth((.25-points[:,1])/(.25-height))
    h = points[:,1]-rim[:,1]
    ease = -.013+.026*smooth((h+.012)/.053)
    ease += .0033*np.cos(a*11+.5)*smooth((h+.005)/.034)
    radial = np.column_stack([np.sin(a),np.zeros_like(a),np.cos(a)])
    band = rim+radial*ease[:,None]
    blend = smooth((.126-h)/.092)[:,None]
    points[:,[0,2]] += blend*(band[:,[0,2]]-points[:,[0,2]])
    shirt.points[rows] = points
    shirt.weights[rows] += blend*(at(pants.weights)-shirt.weights[rows])
    hem(pants,waist,[(1.8,-.7),(4,.8),(6,3.5),(16,8)])


def gather(shirt,pants):
    """A corrective fold for the flight rig. The lap compresses under the
    rib cage as the knees rise. Apply the same shift on the two sides
    of the waist seam.
    """
    # Ease the inside seam over the adductors as the knees close.
    x,y,z = pants.points.T
    inner = smooth((abs(x)-.005)/.025)*smooth((.127-abs(x))/.072)
    x += np.sign(x)*.009*inner*smooth((-.115-y)/.07)*smooth((y+.46)/.159)
    # Compress the lap where it meets the torso. Let the fabric expand
    # around the outside and back of each thigh to retain its volume.
    front = smooth((z-.038)/.132)
    thigh = smooth((.047-y)/.155)*smooth((y+.355)/.155)
    belt = smooth((y+.156)/.165)
    outside = np.sign(x)*smooth((abs(x)-.099)/.084)
    back = .044*thigh*(1-front)
    pants.shapes['gather'] = np.column_stack((.013*outside*thigh,
        -front*(.022*thigh+.012*belt),-front*(.095*thigh+.046*belt)-back))

    x,y,z = shirt.points.T
    front = smooth((z-.038)/.132)*smooth((.328-y)/.195)
    shirt.shapes['gather'] = np.column_stack((np.zeros_like(x),-.012*front,-.046*front))


def socks(model,rig):
    """Fine-ribbed cabin socks with a shaped heel pocket and boxed toe.
    Local section, half-width and depth in mm, pitch in degrees.
    """
    profiles = [
        (142, 0, 37,49,0), (126,0,38,50,0), (114,0,39,50,0),
        (103,0,39,49,0), (87,0,39,48,0), (63,0,38,47,0),
        (44,1,38,46,0), (30,2,37,45,0), (24,1,37,45,3),
        (14,2,38,46,8), (3,4,39,49,18), (-10,7,39,56,31),
        (-23,16,38,60,46), (-30,27,37,61,58), (-37,42,36,54,70),
        (-40,55,36,49,80),(-43,73,37,43,86),
        (-47,89,40,39,89),(-51,104,44,35,90),(-54,126,49,32,90),
        (-56,144,51,30,90),(-57,155,51,29,90),(-58,166,50,28,90),
        (-59,180,47,27,90),(-59,193,40,25,90),(-59,202,31,22,90),
        (-59,208,22,17,90),(-59,212,13,10,90),(-59,213,.15,.14,90),
    ]
    rings = 20
    theta = np.arange(rings)*np.pi*2/rings
    def single(s):
        ankle = model.heads['foot.'+s]
        scale = (model.ends['toe1-2.'+s][2]-ankle[2])/.204
        pts = []
        weights = []
        for h,z,rx,ry,angle in profiles:
            b = np.deg2rad(angle)
            c = np.cos(theta)
            # A flatter sole and a little more volume over the first metatarsal.
            depth = ry*(c+.18*min(angle/90,1)*np.minimum(c,0)*(1-abs(c)))
            side = 1 if s=='L' else -1
            lateral = np.sin(theta)*side
            dx = np.sin(theta)*rx + side*(3-14*smooth((z-156)/55))
            # Compression at the ankle. Bias the outside ankle bone down
            # a little and round out the inside of the ball of the foot.
            if h>0:
                dx -= side*h*.092
                crease = h+6*c+5*lateral-4*c*lateral
                strain = 2.1*folds(crease-31,10)+1.6*folds(crease-58,11)
                depth += c*strain
                dx += np.sin(theta)*strain
            dx += np.sin(theta)*3.2*lateral**2*np.exp(-((h+5*lateral-5)/13)**2)
            y = h+np.sin(b)*depth
            fore = smooth((z-92)/48)*smooth((214-z)/35)
            y -= 2.7*fore*lateral*np.maximum(c,0)
            # Allow for the medial arch, leaving the lateral edge full.
            y += 8*np.maximum(-c,0)*(1-lateral)*np.exp(-((z-71)/36)**2)
            pts.append(np.column_stack((dx,y,z+np.cos(b)*depth)))
            f = smooth((41-h)/58)
            weights.append((1-f)*rig.rigid('knee'+s,rings) + f*rig.rigid('foot'+s,rings))
        surface = np.stack(pts)
        leg = loft(ankle+surface*scale*.001,np.stack(weights))
        # Keep the knit gauge even through the closely spaced heel sections.
        path = np.linalg.norm(np.diff(surface,axis=0),axis=2).mean(axis=1)
        arc = np.r_[0,path.cumsum()]
        arc /= arc[-1]
        leg.uv[:,:,1] = arc[leg.faces//rings]
        return leg.subdivide()
    return merge(single('L'),single('R'))


def insignia(model,shirt):
    """Conform insignia to sleeve curvature and retain the original fabric
    weights and triangle diagonals, even at the top of a reaching motion.
    """
    n = shirt.normals()
    size = model.heads['upperarm01.L'][1]/.483
    def stamp(tile,center,normal,width):
        forward = np.array(normal,dtype=float)
        forward /= np.linalg.norm(forward)
        right = np.cross([0,1,0],forward)
        right /= np.linalg.norm(right)
        up = np.cross(forward,right)
        p = shirt.points-np.array(center)*size
        # Artwork occupies about 60% of a 512 px square.
        uv = np.column_stack((p@right,-p@up))*.60/width
        f = shirt.faces
        depth = (p@forward)[f].mean(axis=1)
        use = ((depth>-.072)&(depth<.073)&((n@forward)[f].mean(axis=1)>.20)&
               (uv[f].min(axis=1)<.32).all(axis=1)&(uv[f].max(axis=1)>-.32).all(axis=1))
        badge = shirt.masked(use)
        badge.points += n[np.unique(f[use])]*.00146
        badge.uv = ((uv[f[use]].clip(-.495,.495)+.5)+[tile%2,tile//2])*.5
        return badge
    def sleeve(side,tile,width):
        shoulder=model.heads['upperarm01.'+side]
        axis=model.heads['lowerarm01.'+side]-shoulder
        sign=1 if side=='L' else -1
        out=np.array([-sign*axis[1],sign*axis[0],0.])
        out/=np.linalg.norm(out)
        center=shoulder+.352*axis+.067*size*out
        return stamp(tile,center/size,out,width)
    # Centre the breast insignia between the placket and the sleeve seam.
    # Match the incline of the cloth over the chest at that height.
    x,y,z=shirt.points.T
    mid=(.405 if model.sex=='female' else .391)*size
    region=(abs(x-.092*size)<.028)&(abs(y-mid)<.026)&(z>.153)
    facing=n[region].mean(axis=0)
    return merge(
        stamp(0,[.092,mid/size,z[region].mean()/size],facing,.077),
        sleeve('L',1,.076),sleeve('R',2,.069),
        stamp(3,[0,.429,-.026],[0,.155,-1],.082),
    )


def stubble(skin,model):
    # A soft beard shadow beneath the jaw and at the sideburns. Evaluate in
    # face space so UV seams on the head and neck remain continuous.
    x,y,z = (skin.points-model.heads['head']).T
    x = abs(x)
    sideburns = smooth((x-.047)/.020)*smooth((.061-y)/.026)*smooth((.066-z)/.026)
    cheek = smooth((-.038+(x-.018)*.64-y)/.022)*smooth((x-.021)/.017)
    jaw = smooth((-.044-y-.32*x)/.014)
    upper = smooth((-.018-y-.49*x)/.009)*smooth((y+.029+.21*x)/.011)*smooth((.036-x)/.018)
    upper *= smooth((x+.004)/.009)
    below = smooth((-.037-y)/.009)*smooth((.022-x)/.017)
    density = np.maximum.reduce((sideburns,cheek,jaw,upper,below))
    density *= smooth((y+.115)/.043)*smooth((z+.006)/.052)*smooth((.085-x)/.014)
    return density

