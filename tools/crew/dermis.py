"""Surface relief and local scattering data for the visible face and arms."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
import subprocess
from zipfile import ZipFile

from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix

from export import triangles
from outfit import smooth,stubble


def detail():
    # The tile supplies relief only. Subtract the mean in each channel,
    # retaining the individual's original complexion and skin pattern.
    cache=Path('.work/shading/skin/cheek.zip')
    folder=Path('public/models/crew')
    folder.mkdir(parents=True,exist_ok=True)
    cache.parent.mkdir(parents=True,exist_ok=True)
    key='fair-natural-pore-human-skin'
    if not cache.is_file():
        url=f'https://cdn.livepbr.com/recipes/{key}/{key}_1k_pbr.zip'
        subprocess.run(['curl','-fLsS','--retry','3','-o',str(cache),url],check=True)
    if sha256(cache.read_bytes()).hexdigest()!='3f19a7eaa791f8af87f4ce589511ac2d9dcba7b67d8b14b30989ec30783d7711':
        raise ValueError('Unexpected skin detail revision')
    with ZipFile(cache) as src:
        def sample(channel):
            im=Image.open(BytesIO(src.read(key+'_'+channel+'.png')))
            a=np.asarray(im,np.float32)
            return a-a.mean(axis=(0,1))
        rough=sample('Roughness')
        coat=sample('CoatWeight')
        height=sample('Height')
        tone=sample('BaseColor')[:,:,1]
        ao=sample('AO')
    # A second, sparse set of hair follicles for the beard and forearms.
    # A continuous distribution of sizes avoids an evenly dotted mask.
    rng=np.random.default_rng(2288)
    n=height.shape[0]
    hair=np.zeros((n,n),np.float32)
    for group,(count,size) in enumerate(((1281,1.61),(1174,1.02),(474,2.14))):
        layer=np.zeros_like(hair)
        ix,iy=rng.integers(0,n,(2,count))
        value=rng.uniform(.29,1.,count)*size*size
        layer[iy,ix]=value
        if group!=1:
            layer[(iy+2)%n,(ix+rng.integers(-1,2,count))%n]=value*.55
        hair+=gaussian_filter(layer,size,mode='wrap')
    height-=gaussian_filter(height,12,mode='wrap')
    relief=height*.069
    carrier=128+tone*5.64+ao*1.67
    gloss=128+coat*3.55-rough*2.15
    packed=np.stack((128+relief,carrier,gloss,127+hair*553),axis=2)
    # Reserve the low alpha range for decoders which premultiply bytes.
    Image.fromarray(packed.round().clip(0,255).astype(np.uint8)).save(
        folder/'skin.webp',quality=94,method=5,exact=True)


def scattering(skin,globe):
    """Short paths through the ear, fingers and nose scatter more light.
    Estimate local thickness along a cone oriented into the tissue.
    Smooth along connected edges only, never across the lip aperture.
    """
    p=skin.points.astype(np.float32)
    normal=skin.normals().astype(np.float32)
    scene=rtcore_scene.EmbreeScene()
    # The globe lies just inside the lower lid and blocks much of the
    # overhead hemisphere. Include it in both thickness and visibility.
    points=np.vstack((p,globe.points.astype(np.float32)))
    faces=np.vstack((skin.faces,len(p)+globe.faces))
    geom=TriangleMesh(scene,points,triangles(faces))
    tangent=np.cross(normal,np.where(np.abs(normal[:,1:2])>.89,
        np.float32([1,0,0]),np.float32([0,1,0])))
    tangent/=np.linalg.norm(tangent,axis=1,keepdims=True).clip(.00001)
    side=np.cross(normal,tangent)
    origin=p-normal*.00024
    glow=np.zeros(len(p),np.float32)
    for i in range(22):
        angle=i*2.39996323
        slope=np.sqrt((i+.5)/22)*.93
        direction=-normal+slope*(tangent*np.cos(angle)+side*np.sin(angle))
        direction/=np.linalg.norm(direction,axis=1,keepdims=True)
        travel=scene.run(origin,direction.astype(np.float32),query='DISTANCE')
        glow+=np.exp(-np.minimum(.29,travel)/.0105)
    # A projected body silhouette is too coarse to resolve the underside
    # of a lip or the shadow of a brow. Store the direction and solid
    # angle of local occlusion on the deforming mesh as a separate lobe.
    blocked=np.zeros((len(p),4),np.float32)
    for i in range(144):
        t=(i+.5)/144
        a=i*2.39996323
        d=normal*np.sqrt(1-t)+np.sqrt(t)*(np.cos(a)*tangent+np.sin(a)*side)
        d=d.astype(np.float32)
        hit=scene.run(p+.00032*normal,d,query='DISTANCE')
        amount=np.clip(1-hit/.079,0,1)**1.42
        blocked[:,:3]+=d*amount[:,None]
        blocked[:,3]+=amount
    blocked/=144
    del scene,geom
    # Approximate a wider red scattering profile by filtering the normal
    # with an edge-aware heat kernel over the mesh in millimetres.
    i=skin.faces.ravel()
    j=np.roll(skin.faces,-1,axis=1).ravel()
    length=np.sum((p[i]-p[j])**2,axis=1)
    agreement=np.sum(normal[i]*normal[j],axis=1)
    transfer=(np.clip(agreement+.16,0,1)**2)*np.exp(-length/.000029)
    matrix=coo_matrix((transfer,(i,j)),shape=(len(p),len(p))).tocsr()
    matrix=(matrix+matrix.T)*.5
    norm=1./(np.asarray(matrix.sum(axis=1))+.65)
    values=np.column_stack((normal,glow/22))
    for _ in range(4):
        values=(matrix@values+.65*values)*norm
    values[:,:3]/=np.linalg.norm(values[:,:3],axis=1,keepdims=True).clip(.001)
    # Suppress variance on fine triangles without broadening the aperture.
    blocked=.46*blocked+.54*(matrix@blocked+.65*blocked)*norm
    return values,blocked


def complexion(skin,model,globe,beard=1.):
    x,y,z=((skin.points-model.heads['head'])*1000).T
    x=np.abs(x)
    face=smooth((y+118)/35)*smooth((129-x)/40)
    def region(x0,y0,z0,w,h,d):
        return np.exp(-((x-x0)/w)**2-((y-y0)/h)**2-((z-z0)/d)**2)
    nose=region(0,3,123,19,30,22)
    temple=region(17,68,103,38,25,29)
    cheek=region(42,8,85,27,24,27)
    ear=region(76,11,1,13,34,29)
    lip=smooth((30-x)/13)*np.exp(-((y+34-.00064*x*x)/8.2)**4)*smooth((z-88)/18)
    lid=region(30,37,99,16,6,13)
    chin=region(0,-58,104,26,17,16)
    finish=(.094+.23*face+.58*nose+.39*temple+.168*cheek+.264*chin+.58*lip+.14*lid)
    warm=.48*nose+.61*cheek+.84*ear+.41*lip+.053*lid
    hair=beard*stubble(skin,model)*(1-lip)*face
    color=np.empty_like(skin.points)
    color[:]=[.792,.749,.699]
    color*=1.-hair[:,None]*[.227,.18,.143]
    color*=1.+warm[:,None]*[.078,-.088,-.045]
    color*=1.+lip[:,None]*[.033,.036,.083]
    transfer,blocked=scattering(skin,globe)
    # A thin eyelid lies on an opaque globe. Treat it differently from
    # exposed cartilage surrounded by air on both sides.
    eye=region(30,37,99,20,12,16)
    gain=np.clip(.62+.6*ear-.49*lip,0,1)*(1.-.94*smooth(eye*2.2))
    transfer[:,3]*=gain
    return dict(color=color,dermis=np.clip(np.column_stack((finish,hair,lip,face)),0,1),
                scatter=transfer,local=blocked)


if __name__=='__main__':
    detail()
