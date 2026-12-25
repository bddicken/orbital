"""PBR material maps for visible clothing, skin and hair, packed into the GLB."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import maximum_filter, gaussian_filter
from fetch import DATA
from outfit import POLO, CARGO
from complexion import finish


class Textiles:
    def __init__(self, path):
        self.path = path
        path.mkdir(parents=True,exist_ok=True)
        self.noise = np.random.default_rng(37)

    def store(self,name,source,res=1024,quality=84):
        image = source if isinstance(source,Image.Image) else Image.fromarray(source.clip(0,255).round().astype(np.uint8))
        if image.width>res:
            image.thumbnail((res,res),Image.Resampling.LANCZOS)
        file = name+'.webp'
        image.save(self.path/file,quality=quality,method=4)
        return file

    def face_arms(self,base,model,skin):
        # There is no reason to ship the unreferenced portions of a UV atlas.
        atlas = Image.open(next((DATA/'skins'/skin).glob('*.png'))).convert('RGB')
        region = Image.new('L',atlas.size)
        mask = ImageDraw.Draw(region)
        for face in np.rint(base.uv*np.array(atlas.size)).astype(int):
            mask.polygon(face.ravel().tolist(),255)
        visible = maximum_filter(np.asarray(region),size=13)>0
        p = np.asarray(atlas).copy()
        p[~visible] = np.median(p[visible],axis=0)
        # Small relief from high-frequency albedo, retaining freckles but
        # suppressing gradients in the baked-in illumination.
        grey = p[:,:,1].astype('float32')
        relief = gaussian_filter(grey,.77)-gaussian_filter(grey,3.3)
        detail=finish(base,model,p,sum(map(ord,skin)),model.age)
        dy,dx = np.gradient(.82*relief+detail)
        bump = np.stack([128-3.68*dx,128+3.68*dy,np.full_like(dx,254)],axis=-1)
        return dict(map=self.store('dermis',p,2048,94),
                    normal=self.store('pores',bump,2048,92), rough=.59, strength=.77)

    def shirt(self,color):
        albedo = Image.open(DATA/POLO/'Polo_Base_Color.png').convert('L')
        value = np.array(albedo,dtype=np.float32)/146
        a = (1+1.51*(value-1))[:,:,None]*np.array(color)
        return dict(map=self.store('pique',a,1536,89),
                    normal=self.store('pique-threads',Image.open(DATA/POLO/'Polo_Normal_OpenGL.png'),1536,88),
                    strength=.74,rough=.91,two=True)

    def cargo(self,color):
        source = Image.open(DATA/CARGO/'cargo_pants_diff.png').convert('LA')
        value,alpha = np.moveaxis(np.array(source,dtype=np.float32),2,0)
        value[alpha<64] = 25
        # Lift the workwear into a light khaki while preserving stitching,
        # creases, belt, thigh and calf pocket flaps.
        y = np.sqrt(value/30)
        a = y[:,:,None]*np.array(color)
        return dict(map=self.store('ripstop',a,1536,87),
                    normal=self.store('ripstop-threads',Image.open(DATA/CARGO/'cargo_pants_norm.png').convert('RGB'),1536,84),
                    strength=.92,rough=.84,two=True)

    def socks(self):
        u,v = np.meshgrid(np.arange(512),np.arange(512))
        a = u/512*2*np.pi
        b = v/512*2*np.pi
        rib = np.sin(64*a)*(.75+.25*np.cos(112*b))
        knit = np.sin(121*b+2.3*np.cos(a*46))*.64 + .9*self.noise.standard_normal(a.shape)
        detail = (3.2+3*(v<180))*rib+4.3*knit
        sole = np.maximum(0,-np.cos(a))
        terry = ((v>391)|((sole>.76)&(v>146)&(v<281))|(v<43))
        base = 114+detail-36*terry-8*sole+12*((v>=392)&(v<395))
        albedo = np.stack((base*.96,base*.98,base),axis=-1)
        dy,dx = np.gradient(detail)
        bump = np.stack([128-5*dx,128+4*dy,np.full_like(dx,245)],axis=-1)
        return dict(map=self.store('knit',albedo,512,90),normal=self.store('knit-fibre',bump,512,79),
                    strength=.7, rough=.94)

    def feature(self,where,size,cutoff=None,rough=.71):
        source = next((DATA/where).glob('*diffuse.png'),None) or next((DATA/where).glob('*.png'))
        return dict(map=self.store(source.stem,Image.open(source),size,91),
                    rough=rough,alpha=cutoff,two=True)

    def irises(self,color):
        source = Image.open(DATA/'eyes/materials'/(color+'_eye.png')).convert('RGB')
        if color=='blue':
            # Keep the sclera and pupil neutral. Desaturate just the
            # coloured annulus under the clear corneal surface.
            p=np.asarray(source,dtype=np.float32)
            y,x=np.indices(p.shape[:2],dtype=np.float32)
            x/=p.shape[1]
            y/=p.shape[0]
            radius=np.minimum(np.hypot(x-.292,y-.709),np.hypot(x-.708,y-.298))
            m=np.clip((.124-radius)/.005,0.,1.)[:,:,None]
            mean=p.mean(axis=2,keepdims=True)
            p=p*(1.-m)+m*(.57*mean+.29*p)*[1.03,.82,.97]
            source=p
        return dict(map=self.store('irises',source,512,94),rough=.216)


    def patches(self,flag):
        from subprocess import run
        file=self.path/'insignia.png'
        run(['node','tools/crew/patches.mjs',flag,str(file)],check=True)
        source = Image.open(file).convert('RGBA')
        rgb = np.array(source).astype(np.float32)
        y,x = np.indices(rgb.shape[:2])
        stitch = .049*np.sin(x*1.82+y*.477)+.039*self.noise.standard_normal(y.shape)
        rgb[:,:,:3] *= (1+stitch)[:,:,None]
        return dict(map=self.store('patch',rgb,1024,94),rough=.85,alpha=.414)

