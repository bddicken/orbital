"""Grow eyebrow fibres on a deforming face. Distances are in metres."""
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from PIL import Image
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from fetch import DATA
from export import triangles
from groom import unit,interpolate,smooth
from mesh import Mesh


def eyebrows(model,rig,skin,pigment,seed=416):
    rng=np.random.default_rng(seed)
    source=model.fit('eyebrows/eyebrow001')
    area=triangles(source.faces)
    corners=source.points[area]
    projected=np.linalg.norm(np.cross(corners[:,1]-corners[:,0],corners[:,2]-corners[:,0]),axis=1)
    # Use the sparsity and outline of the fitted atlas to seed follicles.
    # No card, texture, or transparency is needed on the rendered model.
    image=Image.open(DATA/'eyebrows/eyebrow001/eyebrow001.png')
    uv=source.uv[:,[0,1,2,0,2,3]].reshape(-1,3,2)
    m=24000
    tri=rng.choice(len(area),m,p=projected/projected.sum())
    weight=rng.dirichlet(np.ones(3),m)
    coord=interpolate(uv[tri],weight)
    density=map_coordinates(np.asarray(image)[:,:,3],(coord[:,::-1]*image.width).T,order=1)
    guide=interpolate(corners[tri],weight)
    ids=[]
    for sign in (1,-1):
        valid=(guide[:,0]*sign>0)&(density>11)
        prob=valid*density.astype(float)**.912
        ids.extend(rng.choice(m,576,replace=False,p=prob/prob.sum()))
    n=len(ids)
    p=guide[ids]
    normal=unit(interpolate(source.normals()[area[tri[ids]]],weight[ids]))
    # The inner tuft is nearly vertical. Across the arch the upper and
    # lower rows sweep towards one another, then fall around the temple.
    sign=np.sign(p[:,:1])
    x=abs(p[:,:1])
    t=smooth((x-.012)/.047)
    y=p[:,1:2]-model.heads['head'][1]
    height=y-(.0484+.0031*np.sin((t+.031)*np.pi))
    outer=smooth((x-.038)/.018)
    slope=.272+.836*(1.-smooth((x-.013)/.009))-.569*outer
    slope-=np.clip(height*132,-.488,.465)
    slope+=rng.normal(0,.102,(n,1))
    bend=rng.uniform(.144,.45,(n,1))
    length=rng.uniform(.0026,.00681,(n,1))*(1.-.27*outer)
    steps=5
    curve=np.linspace(0,1,steps)[None,:]
    theta=slope+bend*(.42-curve)
    lateral=unit(np.cross([0.,1.,0.],normal))*sign
    up=unit(np.cross(normal,lateral))*sign
    axis=np.sin(theta)[:,:,None]*up[:,None,:]+np.cos(theta)[:,:,None]*lateral[:,None,:]
    s=(curve-.316)*length
    anchor=p[:,None,:]+axis*s[:,:,None]
    # Project every control point onto the actual subdivided skin. Store
    # its triangle and barycentric coordinates for the expression poses.
    scene=rtcore_scene.EmbreeScene()
    faces=triangles(skin.faces)
    geo=TriangleMesh(scene,skin.points.astype('f'),faces)
    ray=-np.broadcast_to(normal[:,None,:],anchor.shape).reshape(-1,3)
    hit=scene.run((anchor.reshape(-1,3)-.009*ray).astype('f'),ray.astype('f'),output=1)
    assert np.all((hit['primID']>=0)&(hit['tfar']<.023)), 'Brow missing forehead'
    ix=faces[hit['primID']]
    a,b=hit['u'],hit['v']
    bary=np.stack((1-a-b,a,b),axis=1)
    def trace(field):
        return interpolate(field[ix],bary).reshape(n,steps,3)
    points=trace(skin.points)
    outward=unit(trace(skin.normals()))
    curl=rng.uniform(.00034,.00118,(n,1))*(1.-.27*outer)
    lift=curl*np.sin(2.24*curve)-.000116*(1.-curve)**2
    root=rng.uniform(.000039,.000069,(n,1))
    width=root*(1.-.866*curve**1.62)
    def section(center):
        tangent=unit(np.gradient(center,axis=1))
        edge=unit(np.cross(tangent,outward))
        c=center+outward*lift[:,:,None]
        d=edge*width[:,:,None]
        return np.stack((c-d,c+d),axis=2).reshape(-1,3)
    vertices=section(points)
    idx=np.arange(n*steps*2,dtype=np.int32).reshape(n,steps,2)
    sheets=np.concatenate((idx[:,:-1],idx[:,1:,::-1]),axis=2).reshape(-1,4)
    mesh=Mesh(vertices,sheets,np.zeros((len(sheets),4,2)))
    for key in ('lift','focus'):
        mesh.shapes[key]=section(points+trace(skin.shapes[key]))-vertices
    # Accumulate a soft contact shadow on nearby skin. It stays attached
    # when the brow lifts, even when individual hairs are subpixel.
    nearest=cKDTree(points.reshape(-1,3)).query(skin.points,k=14,distance_upper_bound=.0029)[0]
    occlusion=np.exp(-np.square(nearest/.00182)).mean(axis=1)
    pigment*=1.-.337*occlusion[:,None]
    melanin=rng.uniform(.49,1.79,(n,1))
    intensity=(.69+.34*curve)*melanin
    color=intensity.reshape(-1,1)*[.072,.048,.034]
    shine=(.209+.186*curve)*rng.uniform(.67,1.28,(n,1))
    axis=unit(np.gradient(points+outward*lift[:,:,None],axis=1))
    fiber=np.concatenate((axis,shine[:,:,None]),axis=2)
    return rig.bind(mesh,'head'),dict(rough=.765,two=True,color=np.repeat(color,2,axis=0),
                              fiber=np.repeat(fiber.reshape(-1,4),2,axis=0))

