"""Fitted dental arches and tongue, visible through the lip aperture."""
import numpy as np
from PIL import Image
from fetch import DATA
from mesh import merge


def mouth(model,rig):
    arches=rig.bind(model.fit('teeth/teeth_base'),'head')
    tongue=rig.bind(model.fit('tongue/tongue01'),'head')
    def pigment(source,part):
        rgb=np.asarray(Image.open(DATA/source).convert('RGB'),np.float32)
        y,x=rgb.shape[:2]
        idx=(part.uv*[x,y]).astype(int)
        samples=rgb[idx[:,:,1].clip(0,y-1),idx[:,:,0].clip(0,x-1)]
        color=np.zeros_like(part.points)
        counts=np.zeros(len(part.points),np.float32)
        np.add.at(color,part.faces,(samples/255.)**2.2)
        np.add.at(counts,part.faces,1)
        return color/counts[:,None].clip(1)
    result=merge(arches,tongue)
    color=np.vstack((pigment('teeth/teeth_base/teeth.png',arches),
                     pigment('tongue/tongue01/tongue01_diffuse.png',tongue)))
    # Only the small opening between the lips admits light. Avoid the
    # broad specular reflection of the cabin environment in this cavity.
    for name in set(arches.shapes)|set(tongue.shapes):
        result.shapes[name]=np.vstack([p.shapes.get(name,np.zeros_like(p.points)) for p in (arches,tongue)])
    return result,dict(color=color*[.57,.486,.433],rough=.89)
