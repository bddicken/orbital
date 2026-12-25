"""Fine reflectance and relief in the fitted head's own coordinates.

The existing albedo supplies the person's broad complexion. Model the
different scales of pigment, local flush and small creases independently
of the cabin irradiance. No direction of illumination is painted here.
"""
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,map_coordinates
from outfit import smooth


def sample_front(base,model,shape):
    # Work in millimetres, using the centre of the eye joints to register
    # features across different heights and head shapes.
    eyes=(model.heads['eye.L']+model.heads['eye.R'])*.5
    size=np.clip(model.heads['eye.L'][0]/.03049,.931,1.081)
    p=(base.points-eyes)*(1000./size)+[0.,41.43,85.38]
    x,y,z=p[base.faces].mean(axis=1).T
    front=(np.abs(x)<92)&(y>-98)&(y<124)&(z>30)
    order=[0,1,2,0,2,3]
    index=base.faces[front][:,order].reshape(-1,3)
    h,w=shape
    pixels=base.uv[front][:,order].reshape(-1,3,2)*[w,h]-.5
    grid=Image.new('I',(w,h))
    raster=ImageDraw.Draw(grid)
    for i,tri in enumerate(np.rint(pixels).astype(int).reshape(-1,6)):
        raster.polygon(tri.tolist(),fill=i+1)
    labels=np.asarray(grid)
    j,i=np.nonzero(labels)
    k=labels[j,i]-1
    a,b,c=pixels[k].transpose(1,0,2)
    def det(v,q):
        return v[:,0]*q[:,1]-v[:,1]*q[:,0]
    uv=np.column_stack((i,j))-a
    divisor=det(b-a,c-a)
    divisor[np.abs(divisor)<1.e-6]=1.
    u=det(uv,c-a)/divisor
    v=det(b-a,uv)/divisor
    bary=np.clip(np.stack([1.-u-v,u,v],axis=1),0,1)
    xyz=(p[index[k]]*bary[:,:,None]).sum(axis=1)/np.maximum(1.e-6,bary.sum(axis=1)[:,None])
    return j,i,xyz.astype(np.float32)


def finish(skin,model,color,seed,age):
    j,i,points=sample_front(skin,model,color.shape[:2])
    rng=np.random.default_rng(seed)
    u,y,z=points.T
    x=np.abs(u)
    def noise(pitch):
        # With aperiodic spacing between scales, mirrored regions of the
        # face are still different. Samples at a UV seam agree in 3D.
        volume=rng.standard_normal((64,64,64),dtype=np.float32)
        return map_coordinates(volume,points.T/pitch,mode='grid-wrap',order=2)
    def region(dx,dy,spread,height):
        return np.exp(-((x-dx)/spread)**2-((y-dy)/height)**2)
    tissue=smooth((z-45)/30)*smooth((93-x)/22)*smooth((y+94)/22)
    cheek=region(44,6,25,23)
    eye=region(30,32,17,5.8)
    nose=region(8,0,14,14)
    lips=region(9,-34,16,6.1)
    warm=(.53*cheek+.64*nose+.32*lips)
    broad=noise(15.63)
    mid=noise(4.731)
    fine=noise(1.547)
    irregular=noise(.647)
    vessels=(.65*broad+.72*mid+.36*fine+.14*irregular)*(.51+.69*warm)
    pigment=(.49*noise(7.43)+.64*noise(2.267)+.52*noise(.738))
    freckles=np.clip(pigment+.31*fine+.11*broad-1.48,0,1.6)*(.61+.72*cheek)
    # Absorption differs across the three bands. These are artistic,
    # dimensionless variations, not measured skin concentrations.
    tint=vessels[:,None]*[.011,-.019,-.016]+warm[:,None]*[.016,-.038,-.034]
    tint-=(pigment+.218*mid)[:,None]*[.012,.016,.022]
    tint-=freckles[:,None]*[.057,.094,.097]
    tint-=eye[:,None]*[.043,.068,.046]

    # Lower orbital fold, short lateral lines, forehead and lip creases.
    # Use the same displacement for the pass over the lip and cheeks
    # as for the rest of the face, including during a blink or smile.
    def ridge(d,width):
        return np.exp(-np.square((d+.09*fine+.067*irregular)/width))
    age=np.clip(.53+age,.56,1.16)
    dist=y-30.7-.012*(x-31)**2-.51*np.sin(.29*x)-.23*mid
    crease=region(30,31,14,6.6)*(.59*ridge(dist,.52)+.34*ridge(dist+2.04+.36*mid,.66))
    for t,angle in enumerate([.24,-.127,-.4]):
        d=y-37.9+t*1.63-angle*(x-44)-.45*mid
        crease+=.49*ridge(d,.46)*region(50+t*.74,37-t*2.4,7+t,4.9)
    for row in range(3):
        d=y-69.3-row*6.04+1.11*np.sin(.14*u-.81*row)+.58*broad+.37*mid+.0016*x*x
        crease+=ridge(d,.52+.042*row)*(.39+.097*fine)*region(6,72,34,14)
    fold=x-17+.415*(y+6)+.0055*(y+6)**2+.46*mid
    crease+=.47*ridge(fold,1.39)*region(24,-19,13,14)
    crease*=age
    crease+=lips*np.square(np.cos(u*2.4+.041*u*(y+34)+.57*mid))*.64
    crease*=tissue
    rgb=color[j,i].astype(np.float32)
    rgb*=1.+tint*tissue[:,None]-crease[:,None]*[.089,.114,.095]
    color[j,i]=np.clip(rgb+.5,0,255).astype(np.uint8)
    relief=np.zeros(color.shape[:2],np.float32)
    relief[j,i]=(-10.7*crease+.97*irregular+.49*fine)*tissue
    return gaussian_filter(relief,.49)
