"""Build the fitted pose, including per-vertex fabric contact shadows."""
import hashlib
import json
import os
from pathlib import Path
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from mesh import Mesh


def triangles(faces):
    return faces[:,[0,1,2,0,2,3]].reshape(-1,3).astype(np.int32)


def visibility(parts, cache):
    count = int(os.getenv('CREW_AO',88))
    pts = np.concatenate([g.points for _,g,_ in parts]).astype(np.float32)
    normals = np.concatenate([g.normals() for _,g,_ in parts]).astype(np.float32)
    faces = []
    offset = 0
    excluded = {'brows','lashes','hair','embroidered'}
    for name,m,options in parts:
        if name not in excluded:
            faces.append(triangles(m.faces)+offset)
        offset += len(m.points)
    indices = np.concatenate(faces)
    key = hashlib.sha1(pts.tobytes()+normals.tobytes()+indices.tobytes()).hexdigest()[:20]
    cached = cache/f'ao-{key}-{count}.npy'
    if cached.exists():
        return np.load(cached)
    scene = rtcore_scene.EmbreeScene()
    geometry = TriangleMesh(scene,pts,indices)
    total = np.zeros(len(pts),np.float32)
    occlusion = np.zeros_like(total)
    origins = pts+normals*.00049
    k = np.arange(count)+.5
    h = 1-2*k/count
    r = np.sqrt(1-h*h)
    theta = 2.399963229728653*k
    for ray in np.stack([r*np.cos(theta),h,r*np.sin(theta)],axis=1).astype(np.float32):
        weight = normals @ ray
        i = np.flatnonzero(weight>0)
        length = scene.run(origins[i],np.tile(ray,(len(i),1)),query='DISTANCE')
        total[i] += weight[i]
        occlusion[i] += weight[i]*np.square(np.clip(1-length/.126,0,1))
    ao = 1-occlusion/total.clip(.001)
    np.save(cached,ao)
    return ao


class Export:
    def __init__(self,path,rig):
        self.path = path
        self.rig = rig
        self.parts = []
        self.path.mkdir(parents=True,exist_ok=True)

    def add(self,name,geom,material):
        self.parts.append((name,geom,material))

    def write(self):
        solids = [p for p in self.parts if 'axis' not in p[2]]
        ao = visibility(solids,self.path)
        stream = (self.path/'surfaces.bin').open('wb')
        desc = {'bones':self.rig.joints,'meshes':[]}

        def attr(array,kind,dtype='<f4'):
            assert np.all(np.isfinite(array))
            record = [kind,dtype,stream.tell(),int(array.size)]
            array.astype(dtype).tofile(stream)
            return record

        offset = 0
        for name,g,appearance in self.parts:
            # UV seams split vertices only at this stage. Vertex lighting and
            # the deformed normals on either side remain continuous.
            pairs = np.column_stack((g.faces.ravel(),g.uv.reshape(-1,2)))
            unique,indices = np.unique(pairs.round(7),axis=0,return_inverse=True)
            points = unique[:,0].astype(np.int32)
            uv = unique[:,1:]
            tris = triangles(indices.reshape(-1,4))
            axis = appearance.pop('axis',None)
            normals = g.normals() if axis is None else axis
            bones,weight = self.rig.packed(g.weights)
            attribs = dict(POSITION=attr(g.points[points],'VEC3'),
                           NORMAL=attr(normals[points],'VEC3'),
                           TEXCOORD_0=attr(uv,'VEC2'),
                           JOINTS_0=attr(bones[points],'VEC4','<u2'),
                           WEIGHTS_0=attr(weight[points],'VEC4'))
            for extra in ('ocular','dermis','scatter','local','fiber'):
                if extra in appearance:
                    attribs['_'+extra.upper()] = attr(appearance.pop(extra)[points],'VEC4')
            shadow = {'iris':.28,'lashes':.29,'hair':.38,'brows':.39,'face':.79}.get(name,.85)
            if axis is not None:
                # Fibres carry their own optical depth along each guide.
                light = np.ones(len(points))
            else:
                light = (1-shadow)+shadow*ao[offset+points].clip(0,1)**1.35
                offset += len(g.points)
            color = appearance.pop('color',None)
            values = np.repeat(light[:,None],3,axis=1)
            if color is not None:
                values *= color[points]
            attribs['COLOR_0'] = attr(values,'VEC3')
            targets = {}
            for shape,delta in g.shapes.items():
                alt = Mesh(g.points+delta,g.faces,g.uv)
                targets[shape] = dict(POSITION=attr(delta[points],'VEC3'),
                                      NORMAL=attr((alt.normals()-normals)[points],'VEC3'))
            desc['meshes'].append(dict(name=name,attributes=attribs,indices=attr(tris,'SCALAR','<u4'),
                                       material=appearance,targets=targets))
            print(name,len(tris),'triangles', round(float(light.mean()),3),'illumination')
        stream.close()
        (self.path/'model.json').write_text(json.dumps(desc))

