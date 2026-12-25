"""Fit garments and face pieces to an original adult character using the
CC0 MakeHuman hm08 attachment weights. No MakeHuman runtime required.
"""
import json
import numpy as np
from fetch import DATA
from mesh import load_obj


def target(name, shape):
    result = np.zeros(shape)
    path = DATA / 'targets' / (name + '.target')
    rows = [s for s in path.read_text().splitlines() if s.strip() and not s.startswith('#')]
    if rows:
        values = np.loadtxt(rows,ndmin=2)
        result[values[:,0].astype(int)] = values[:,1:4]
    return result


def fit_part(model, path):
    root = DATA/path
    desc = next(root.glob('*.mhclo'))
    scales = np.ones(3)
    lines = []
    inside = False
    obj = None
    for line in desc.read_text().splitlines():
        words = line.split()
        if not words or words[0].startswith(('#','//')):
            continue
        if words[0]=='verts':
            inside=True
        elif words[0].endswith('_scale'):
            k = 'xyz'.index(words[0][0])
            span = model.raw[int(words[1]),k]-model.raw[int(words[2]),k]
            scales[k] = abs(span)/float(words[3])
        elif words[0]=='obj_file':
            obj = words[1]
        elif inside and words[0].isdigit():
            lines.append(words if len(words)==9 else [words[0]]*3+[1,0,0,0,0,0])
        elif words[0] in ('weights', 'delete_verts'):
            inside=False
    mesh = load_obj(root/obj)
    if len(lines)!=len(mesh.points):
        raise ValueError(f'{desc.stem} attachment has {len(lines)} records for {len(mesh.points)} points')
    data = np.array(lines,dtype=float)
    index = data[:,:3].astype(np.int32)
    coefficients = data[:,3:6,None]
    def mapped(points):
        return np.sum(points[index]*coefficients,axis=1)
    mesh.points = model.metric(mapped(model.raw)+scales*data[:,6:9])
    mesh.weights = mapped(model.base.weights)
    for name,delta in model.base.shapes.items():
        if (('lashes' in path and name.startswith('blink_')) or
            ('brows' in path and name in ('lift','focus')) or
            (path.startswith(('teeth/','tongue/')) and name=='breath')):
            motion=mapped(delta)
            if np.max(np.abs(motion))>1.e-6:
                mesh.shapes[name]=motion
    return mesh


class Person:
    def __init__(self, *, sex='male', ancestry=(.65,.23,.12), age=.204, height=1.794,
                 muscle=.36, details=None, build=.04):
        self.age=age
        self.sex=sex
        self.base = load_obj(DATA/'3dobjs/base.obj','body')
        points = self.base.points.copy()
        def apply(name, weight):
            if weight:
                points[:] += weight*target(name,points.shape)

        origins = list(zip(('caucasian','asian','african'), ancestry))
        for phase,t in [('young',1-age),('old',age)]:
            for region,value in origins:
                apply(f'macrodetails/{region}-{sex}-{phase}',t*value)
            for m,mass in [('maxmuscle',muscle),('averagemuscle',1-muscle)]:
                for w,amount in [('maxweight',build),('averageweight',1-build)]:
                    apply(f'macrodetails/universal-{sex}-{phase}-{m}-{w}', t*mass*amount)
        for name,value in (details or {}).items():
            apply(name,value)
        self.raw = points
        low = points[np.unique(self.base.faces),1]
        self.scale = height/np.ptp(low)

        rig = json.loads((DATA/'rigs/default.mhskel').read_text())
        weights = json.loads((DATA/'rigs/default_weights.mhw').read_text())['weights']
        self.heads = {}
        self.ends = {}
        for name, desc in rig['bones'].items():
            self.heads[name] = points[rig['joints'][desc['head']]].mean(axis=0)
            self.ends[name] = points[rig['joints'][desc['tail']]].mean(axis=0)
        self.origin = self.heads['root']
        self.base.points = self.metric(points)
        self.heads = {b:self.metric(p) for b,p in self.heads.items()}
        self.ends = {b:self.metric(p) for b,p in self.ends.items()}
        self.original = rig['bones']
        self.bones = list(weights)
        mat = np.zeros((len(points),len(weights)))
        for j, records in enumerate(weights.values()):
            if not records:
                continue
            table = np.asarray(records)
            mat[table[:,0].astype(int),j] = table[:,1]
        self.base.weights = mat
        def muscle(unit):
            return sum(target('expression/units/'+name+'/'+unit,points.shape)*k for name,k in origins)*self.scale
        for side in ('left','right'):
            self.base.shapes['blink_'+side]=muscle('eye-'+side+'-closure')
        self.base.shapes['breath']=muscle('mouth-open')
        self.base.shapes['smile']=muscle('mouth-corner-puller')+.29*muscle('mouth-elevation')
        self.base.shapes['seal']=muscle('mouth-compression')
        self.base.shapes['lift']=muscle('eyebrows-left-up')+.85*muscle('eyebrows-right-up')
        self.base.shapes['focus']=.92*muscle('eyebrows-left-down')+muscle('eyebrows-right-down')

    def metric(self,p):
        return (p-self.origin)*self.scale

    def fit(self,name):
        return fit_part(self,name)


if __name__=='__main__':
    model = Person()
    p = model.base.points
    for k,v in model.heads.items():
        if k.endswith('.R') or k.startswith(('toe','tongue','metacarpal','special','oris','levator','oculi','risorius','temporalis','breast','orbicularis')):
            continue
        if 'finger' in k and '1.' not in k:
            continue
        print(k, v.round(3), model.ends[k].round(3))
    print('Scale',model.scale,'shape',model.base.faces.shape,'zero weights', (model.base.weights.sum(axis=1)<.9).sum())
    for id in ['clothes/cortu_cargo_pants','clothes/namuhekam_male_polo_shirt','hair/short04','eyes/high-poly','eyebrows/eyebrow004','eyelashes/eyelashes02']:
        g=model.fit(id)
        x=g.points
        print(id,len(x),x.min(axis=0).round(3),x.max(axis=0).round(3),g.weights.sum(axis=1).min().round(2))

