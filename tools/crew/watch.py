"""Wrist chronometer on the left forearm. Dial is driven by simulation UTC."""
import numpy as np
from mesh import loft,merge


def instrument(rig,model):
    p = model.heads
    x = p['wrist.L'] - p['lowerarm01.L']
    x /= np.linalg.norm(x)
    z = np.cross(x,p['finger5-1.L']-p['finger2-1.L'])
    z /= np.linalg.norm(z)
    y = np.cross(z,x)
    transform = np.stack((x,y,z))
    origin = p['wrist.L']+np.array([-.037,-.0006,.0012])@transform
    weights = sum(rig.rigid(b,1)[0]*w for b,w in [('twistL',.52),('handL',.059),('elbowL',.421)])
    components,colors = [],[]

    def metal(section,pigment):
        components.append(section)
        color = (np.array(pigment)/255)**2.2
        colors.append(np.broadcast_to(color,section.points.shape))

    def part(grid):
        q = np.stack(grid)
        xyz = .001*q@transform+origin
        return loft(xyz,np.broadcast_to(weights,(*xyz.shape[:2],len(weights))))

    def band(profile,shade,offset=0):
        t = np.arange(48)*np.pi*2/48
        v = np.cos(t)
        w = np.sin(t)
        metal(part([np.column_stack((np.full_like(t,a+offset),
              (28.55+b-.052*a)*v,(23.58+b-.126*a)*w)) for a,b in profile]),shade)

    def rings(profile,center=(0,0,0),facets=48,vertical=False):
        angle = np.arange(facets)*np.pi*2/facets
        grid = []
        for r,h in profile:
            q = np.column_stack((r*np.cos(angle),r*np.sin(angle),np.full_like(angle,h)))
            if vertical:
                q = q[:,[2,0,1]]
            grid.append(q+center)
        return part(grid)

    band([(11.26,.1),(11.21,1.98),(10.62,2.33),(-10.62,2.33),(-11.21,1.98),
          (-11.26,.1),(-10.4,-1.37),(10.4,-1.37),(11.26,.1)],(28,29,31))
    for i in (-1,1):
        band([(.4,2.32),(.21,2.78),(-.21,2.78),(-.4,2.32)],(52,54,58),9.51*i)
    metal(rings([(.04,31),(18,31),(20,30),(21,28),(20,23.3),(16,21.2),(.04,21.2)]),(31,33,35))
    metal(rings([(19.72,30.7),(21.2,30.7),(21.41,29.6),(21.25,28.8),(19.6,28.6)]),(145,146,149))
    metal(rings([(15.7,30),(16,33.8),(16.68,34.2),(20.95,33.9),(21.26,32.9),(21,30.36)]),(42,45,47))
    metal(rings([(15.82,32.91),(15.91,33.9),(16.57,34.35),(17,34.23)]),(126,133,138))
    for k in range(60):
        angle = np.pi*2*k/60
        major = k%5==0
        shade = (208,211,212) if k else (245,110,41)
        size = .68 if major else .284
        metal(rings([(.001,.213),(size,.18),(size,0)],
             (18.92*np.cos(angle),18.92*np.sin(angle),34.031),6),shade)
    for k in [-1,1]:
        for j in [-1,1]:
            metal(rings([(.015,3.2*k),(2.45,3.05*k),(2.6,2.67*k),(2.47,-2.14*k)],
                  (k*19.2,j*8.62,27.72),16,True),(191,90,52) if k==j==1 else (115,119,122))

    casing = merge(*components)
    dial = rings([(.01,32.67),(16,32.67)])
    xy = (dial.points-origin)@transform.T
    dial.uv = .5+xy[dial.faces,:2]*np.array([1,-1])/.032
    return [(casing,dict(rough=.428,metal=.382,two=True,color=np.vstack(colors))),
            (dial,dict(rough=.303,metal=.175))]

