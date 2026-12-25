"""Clothing fitted in the same metric space as the cabin and the animation rig."""
import numpy as np
from mesh import loft, merge, hem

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


def top(model, rig):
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
    w = g.weights
    for side in 'LR':
        t = rig.index['thigh'+side]
        w[:,rig.index['pelvis']] += w[:,t]*.68
        w[:,t] *= .32
    phase = np.arctan2(x,z-.081)
    soft = np.sin(20*y+phase*3)*np.cos(3*phase-7*y)
    offset = .0032*soft + .0011*np.sin(17*phase+4*y)
    for i in range(4):
        offset += (.003+.002*np.cos(3*phase+i))*folds(
            y-.032-.047*i+.016*np.sin(phase*2+i)+x*.117*np.cos(phase+i),.018)
    offset *= smooth((.35-y)/.13)*smooth((y+.013)/.038)
    offset += .0025*folds(.417-y-.13*np.cos(phase*2.2),.013)*smooth((abs(x)-.03)/.058)
    g.points += g.normals()*offset[:,None]
    def edge(p,n):
        yield p-.0018*n-[0,.0009,0]
        yield p-.0045*n+[0,.002,0]
        yield p-.005*n+[0,.015,0]
    hem(g,lambda pts:pts[:,1]<.054,edge)
    return g


def trousers(model, rig):
    g = rig.bind(model.fit(CARGO)).subdivide(3)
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
    def edge(p,n):
        yield p-.002*n-[0,.0006,0]
        yield p-.005*n+[0,.003,0]
        yield p-.011*n+[0,.019,0]
    hem(g,lambda pts:pts[:,1]<-.62*scale,edge)
    return g


def socks(model,rig):
    """Fine-ribbed cabin socks with a shaped heel pocket and boxed toe.
    Local section, half-width and depth in mm, pitch in degrees.
    """
    profiles = [
        (142, 0, 41,52,0), (126,0,42,52,0), (114,0,41,52,0),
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
            dx = np.sin(theta)*rx + (1 if s=='L' else -1)*(3-14*smooth((z-156)/55))
            if h>0:
                dx += (-1 if s=='L' else 1)*h*.092
            pts.append(np.column_stack((dx,h+np.sin(b)*depth,z+np.cos(b)*depth)))
            f = smooth((41-h)/58)
            weights.append((1-f)*rig.rigid('knee'+s,rings) + f*rig.rigid('foot'+s,rings))
        return loft(ankle+np.stack(pts)*scale*.001,np.stack(weights)).subdivide()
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

