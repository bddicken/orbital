"""Continuous fixture lighting for the six curved walls of a transfer bay."""
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import distance_transform_edt
from .charts import length, unit


class Shell:
    def __init__(self, p, n, faces, center, radius):
        self.center = np.asarray(center, np.float32)
        self.radius = radius
        # Only the analytic lining has both this radius and its inward
        # normal. Nearby fasteners, cable clips and hatch seals stay put.
        self.vertices = length((p-self.center)+radius*n) < .00001
        self.faces = self.vertices[faces].all(axis=1)
        self.triangles = faces[self.faces]
        if not len(self.triangles):
            raise ValueError('Missing spherical pressure lining')

    def chart(self, p, coords, width, pad):
        # Equiangular cube faces keep a similar pitch at the panel
        # corners and the flange. Use the triangle centre to assign
        # boundary vertices unambiguously to one of the adjoining faces.
        cell = min(width//6, int(np.ceil(self.radius*np.pi/.009))+2*pad+1)
        size = cell-2*pad
        height = (cell+63)//64*64
        d = p-self.center
        mid = d[self.triangles].mean(axis=1)
        axis = np.argmax(np.abs(mid), axis=1)
        side = 2*axis+(mid[np.arange(len(mid)),axis] < 0)
        seen = np.zeros(len(p), bool)
        rect = np.empty((6,4), np.int32)
        directions = np.empty((6,size,size,3), np.float32)
        t = np.tan(np.linspace(-np.pi/4, np.pi/4, size))
        for i in range(6):
            v = np.unique(self.triangles[side==i])
            if not len(v) or seen[v].any():
                raise ValueError('Missing panel or welded UV seam')
            seen[v] = True
            z = i//2
            x,y = (z+1)%3,(z+2)%3
            rect[i] = [i*cell+pad,pad,size,size]
            uv = .5+np.arctan2(d[v][:,[x,y]], np.abs(d[v,z,None]))*(2/np.pi)
            coords[v] = rect[i,:2]+.5+uv*(size-1)
            directions[i,:,:,x] = t[None,:]
            directions[i,:,:,y] = t[:,None]
            directions[i,:,:,z] = 1 if i%2==0 else -1
        return unit(directions),rect,height

    def height(self, p, width, pad):
        return self.chart(p,np.zeros((len(p),2)),width,pad)[2]

    def place(self, coords, width, offset, height):
        # Ordinary charts already have normalized UVs. The new lining
        # still has pixel coordinates local to the strip being appended.
        # Rescaling both would slide shadows away from their casters.
        coords[~self.vertices,1] *= offset/height
        coords[self.vertices] = (coords[self.vertices]+[0,offset])/[width,height]

    def sample(self, p, coords, width, pad, trace):
        rays,rect,height = self.chart(p,coords,width,pad)
        # The triangles are chords of the ideal sphere. Start each light
        # ray on the actual mesh to avoid casting through its back face.
        scene = rtcore_scene.EmbreeScene()
        mesh = TriangleMesh(scene,p,self.triangles)
        directions = rays.reshape(-1,3)
        origins = np.broadcast_to(self.center,directions.shape).copy()
        depth = scene.run(origins,directions,query='DISTANCE')
        hit = np.abs(depth-self.radius) < .003
        i,y,x = np.where(hit.reshape(rays.shape[:-1]))
        # A one-texel patch has a position and normal of its own. The
        # regular solver still traces all the real lights and blockers.
        fields = np.zeros((len(i),4,3),np.float32)
        fields[:,0] = self.center + directions[hit]*depth[hit,None]
        fields[:,3] = -directions[hit]
        cells = np.ones((len(i),4),np.int32)
        cells[:,0],cells[:,1] = rect[i,0]+x,rect[i,1]+y
        values = trace(fields,cells,width,height)
        # Extend the last valid samples over the circular cutouts before
        # filtering so that a hatch never develops a black fringe.
        for valid,(left,top,w,h) in zip(hit.reshape(rays.shape[:-1]),rect):
            if not valid.any():
                raise ValueError('Empty lighting chart for spherical panel')
            dist,nearest = distance_transform_edt(~valid,return_indices=True)
            border = (~valid)&(dist<=8)
            patch = values[top:top+h,left:left+w]
            patch[border] = patch[nearest[0][border],nearest[1][border]]
        pitch = self.radius*np.pi/(2*(rect[0,2]-1))
        steps = np.zeros((6,4,3),np.float32)
        steps[:,1,0] = steps[:,2,1] = pitch
        return values,rect,steps
