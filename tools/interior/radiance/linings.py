"""Fixture lighting for curved cloth liners and tunnel walls.

Build.lining() stores a sheet number and a position within that sheet for
every vertex. Sample the actual triangles on an even grid in sheet space.
Creases, seams and tapering ends need no analytic description here.
"""
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from .charts import length, unit


class Sheets:
    def __init__(self, p, n, faces, address):
        self.normals = n
        self.address = np.zeros((len(p),3),np.float32)
        self.address[:len(address)] = address
        self.vertices = self.address[:,0] > 0
        sheet = self.address[:,0].astype(np.int32)[faces]
        self.faces = self.vertices[faces].all(axis=1)
        if np.any(sheet[self.faces].min(axis=1) != sheet[self.faces].max(axis=1)):
            raise ValueError('Welded seam between two sheets')
        self.triangles = faces[self.faces]
        self.sheet = sheet[self.faces][:,0]
        if not len(self.triangles):
            raise ValueError('Missing curved lining')

    def dimensions(self, p, ids):
        """Mean length along each side of a sheet, from its triangles."""
        result = []
        for i in ids:
            v = self.triangles[self.sheet == i]
            st,xyz = self.address[v][:,:,1:].astype(np.float64),p[v].astype(np.float64)
            edges = np.linalg.inv(st[:,1:]-st[:,:1])@(xyz[:,1:]-xyz[:,:1])
            area = length(np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]))
            result.append(np.average(length(edges),axis=0,weights=area))
        return np.array(result)

    def chart(self, p, coords, width, pad):
        ids = np.unique(self.sheet)
        size = self.dimensions(p,ids)
        # Cloth within reach needs about the same grid as the smaller
        # panels. A long tunnel behind the stowage can be coarser.
        pitch = np.clip(.003*(size.max(axis=1)/.6)**.4,.0025,.0064)
        shape = np.maximum(np.ceil(size/pitch[:,None]),4).astype(np.int32)+1
        shape[:,0] = np.minimum(shape[:,0],width-2*pad)
        rect = np.zeros((len(ids),4),np.int32)
        rect[:,2:] = shape
        x = y = row = 0
        for i in np.lexsort((-shape[:,0],-shape[:,1])):
            w,h = shape[i]+2*pad
            if x+w > width:
                x,y,row = 0,y+row,0
            rect[i,:2] = x+pad,y+pad
            x += w
            row = max(row,h)
        for i,(left,top,w,h) in zip(ids,rect):
            at = np.unique(self.triangles[self.sheet == i])
            coords[at] = [left+.5,top+.5]+self.address[at,1:]*[w-1,h-1]
        return ids,rect,size,(y+row+63)//64*64

    def height(self, p, width, pad):
        return self.chart(p,np.zeros((len(p),2)),width,pad)[3]

    def place(self, coords, width, offset, height):
        coords[~self.vertices,1] *= offset/height
        coords[self.vertices] = (coords[self.vertices]+[0,offset])/[width,height]

    def sample(self, p, coords, width, pad, trace):
        ids,rect,size,height = self.chart(p,coords,width,pad)
        # Find the triangle beneath each texel in the flat page itself.
        # The sheets already occupy separate rectangles.
        flat = np.zeros((len(p),3),np.float32)
        flat[self.vertices,:2] = coords[self.vertices]-.5
        scene = rtcore_scene.EmbreeScene()
        mesh = TriangleMesh(scene,flat,self.triangles)
        cells = []
        for left,top,w,h in rect:
            y,x = np.mgrid[top:top+h,left:left+w]
            cells.append(np.stack((x.ravel(),y.ravel()),axis=1))
        cells = np.concatenate(cells).astype(np.int32)
        corner = np.repeat(rect[:,:2],rect[:,2]*rect[:,3],axis=0)
        limit = np.repeat(rect[:,2:]-1,rect[:,2]*rect[:,3],axis=0)
        # The outer texels lie exactly on the boundary of the sheet.
        inside = np.clip(cells-corner,.004,limit-.004)+corner
        rays = np.column_stack((inside,np.ones(len(cells)))).astype(np.float32)
        hit = scene.run(rays,np.broadcast_to(np.float32([0,0,-1]),rays.shape).copy(),query='INTERSECT',output=1)
        if np.any(hit['primID'] < 0):
            raise ValueError('Gap in a curved lining')
        corners = self.triangles[hit['primID']]
        u,v = hit['u'][:,None],hit['v'][:,None]
        def blend(values):
            a,b,c = (values[corners[:,k]] for k in range(3))
            return a*(1-u-v)+b*u+c*v
        fields = np.zeros((len(cells),4,3),np.float32)
        fields[:,0] = blend(p)
        fields[:,3] = unit(blend(self.normals))
        boxes = np.ones((len(cells),4),np.int32)
        boxes[:,:2] = cells
        values = trace(fields,boxes,width,height)
        steps = np.zeros((len(ids),4,3),np.float32)
        steps[:,1,0],steps[:,2,1] = (size/(rect[:,2:]-1)).T
        print('  sheets',len(ids),'rows',height,'M samples',round(len(cells)/1e6,3),flush=True)
        return values,rect,steps
