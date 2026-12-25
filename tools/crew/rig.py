"""Condense the hm08 deformation rig to the chains used by the flight solver."""
import numpy as np


class Rig:
    def __init__(self, model):
        self.joints = []
        self.index = {}
        self.map = np.zeros((len(model.bones), 0))

        def joint(name, parent, anchor, *subsumed):
            if parent is not None:
                assert parent in self.index
            self.index[name] = len(self.joints)
            self.joints.append(dict(name=name, parent=parent, p=model.heads[anchor].tolist(),
                                    end=model.ends[anchor].tolist()))
            source = [b in (anchor, *subsumed) for b in model.bones]
            self.map = np.column_stack((self.map, source))

        joint('pelvis', None, 'spine05', 'spine04', 'root', 'pelvis.L', 'pelvis.R')
        joint('spine', 'pelvis', 'spine03', 'spine02')
        joint('chest', 'spine', 'spine01', 'breast.L', 'breast.R')
        joint('neck', 'chest', 'neck01', 'neck02', 'neck03')
        joint('head', 'neck', 'head')

        for s in 'LR':
            def limb(name, parent, source, *extra):
                joint(name+s, parent, source+'.'+s, *(k+'.'+s for k in extra))
            limb('eye','head','eye')
            limb('clavicle','chest','clavicle','shoulder01')
            limb('arm','clavicle'+s,'upperarm01','upperarm02')
            limb('elbow','arm'+s,'lowerarm01')
            limb('twist','elbow'+s,'lowerarm02')
            limb('hand','twist'+s,'wrist',*(f'metacarpal{i}' for i in range(1,5)))
            for digit in range(1,6):
                parent = 'hand'+s
                for n in (1,2,3):
                    name = f'finger{s}{digit}{n}'
                    joint(name,parent,f'finger{digit}-{n}.{s}')
                    parent = name
            limb('thigh','pelvis','upperleg01','upperleg02')
            limb('knee','thigh'+s,'lowerleg01','lowerleg02')
            limb('foot','knee'+s,'foot',*(f'toe{i}-{j}' for i in range(1,6) for j in range(1,4)))

        # Condense the original facial groups. Lids use separate morph targets.
        self.map[self.map.sum(axis=1)==0,self.index['head']] = 1
        assert np.all(self.map.sum(axis=1)==1)

    def rigid(self, name, n):
        result = np.zeros((n,len(self.joints)))
        result[:,self.index[name]] = 1
        return result

    def bind(self, mesh, fixed=None):
        if fixed:
            mesh.weights = self.rigid(fixed,len(mesh.points))
        else:
            w = (mesh.weights @ self.map).clip(0,1)
            if np.any(w.sum(axis=1)<.1):
                raise ValueError('Unweighted '+str(mesh.points[w.sum(axis=1)<.1][:4]))
            mesh.weights = w/w.sum(axis=1,keepdims=True)
        return mesh

    @staticmethod
    def packed(weights):
        indices = np.argsort(-weights,axis=1,kind='stable')[:,:4]
        w = np.take_along_axis(weights,indices,axis=1)
        w[w<.002] = 0.
        indices[w==0] = 0
        norm = np.sum(w,axis=1,keepdims=True)
        assert norm.min()>.6
        return indices.astype('uint8'), (w/norm).astype('float32')

