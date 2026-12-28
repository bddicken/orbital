"""Shared light transport states for covers, exposed equipment and inserts."""
from dataclasses import dataclass
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from . import illuminate


@dataclass
class State:
    p: np.ndarray
    n: np.ndarray
    light: np.ndarray
    board: object


def encode(light):
    # One unit is diffuse irradiance divided by pi. The square root keeps
    # shadow precision and leaves two stops above a reference white.
    return np.rint(np.sqrt(np.clip(light,0,4))*127.5).astype(np.uint8)


def resting_faces(faces,parts):
    # The inboard airlock hatch is installed only during EVA transfer.
    # All three corners of a face belong to the same primitive.
    for part in parts:
        if part.get('transit'):
            start = part['first']
            faces = faces[(faces[:,0]<start) | (faces[:,0]>=start+part['n'])]
    return faces


def covered_vertices(P,parts):
    # Associate fixed geometry with the smallest cover shielding it.
    # Covers sit in the rack plane. Restrict tracing to their footprints
    # and the depth of one rack, with a small margin across the seal.
    covers={}
    swings={}
    receivers={}
    for p in parts:
        if not p['cover']:
            continue
        points=P[p['first']:p['first']+p['n']]
        lo,hi=points.min(axis=0),points.max(axis=0)
        owner=p['cover']
        if 'receivers' in p:
            receivers[owner]=p['receivers']
        if p['angle']:
            pivot=np.asarray(p['pivot'])
            axis=np.asarray(p['axis'])
            radius=np.linalg.norm(np.cross(points-pivot,axis),axis=1).max()
            swings.setdefault(owner,[]).append((pivot,axis,radius))
        if owner in covers:
            low,high=covers[owner]
            lo,hi=np.minimum(lo,low),np.maximum(hi,high)
        covers[owner]=lo,hi
    ids=np.zeros(len(P),np.uint8)
    for key in sorted(covers,key=lambda k:np.prod(covers[k][1]-covers[k][0]),reverse=True):
        lo,hi=covers[key]
        axis=np.argmin(hi-lo)
        # A shade turns in the plane of its backing, unlike a rack door
        # that lifts away from it. Include its pivot circle so one wide
        # receiver can capture the shadow at both ends of the stroke.
        for pivot,direction,radius in swings.get(key,()):
            if abs(direction[axis])>.999:
                across=np.arange(3)!=axis
                lo[across]=np.minimum(lo[across],pivot[across]-radius)
                hi[across]=np.maximum(hi[across],pivot[across]+radius)
        lo,hi=lo-.023,hi+.023
        if lo[axis]+hi[axis]<0:
            lo[axis]-=.706
        else:
            hi[axis]+=.706
        # A cover parked above a recess casts across its entire lining.
        # The two outer edges can both lie beyond the moving hardware.
        if key in receivers:
            lo,hi=receivers[key]
        mask=np.ones(len(P),bool)
        for i in range(3):
            mask&=(P[:,i]>=lo[i])&(P[:,i]<=hi[i])
        ids[mask]=key
    for p in parts:
        ids[p['first']:p['first']+p['n']]=0
    return ids


def transform(part,v,point=False,fraction=1.):
    axis=np.array(part['axis'],np.float64)
    center=np.array(part['pivot'])
    angle=part['angle']*fraction
    c,s=np.cos(angle),np.sin(angle)
    q=v-center if point else v
    rotated=q*c+np.cross(axis,q)*s+np.outer(q@axis,axis)*(1-c)
    if point:
        rotated+=center+np.array(part['shift'])*fraction
    return rotated


def powered(light,board):
    # Fractions retain the colour of a magenta plant lamp in a mixed
    # field. Discard sub-quantisation spill far outside the chamber.
    fraction=np.clip(board/np.maximum(light,.001),0,1)
    fraction[board<.00052]=0
    return np.rint(fraction*255).astype(np.uint8)


def solve(p,n,f,albedo,lights,independent,initial=None,active=None,isolated=False,fine=None,enclosed=False):
    def pass_light(sources,board):
        seed=None if initial is None else (initial.board if board else initial.light)
        return illuminate(p,n,f,albedo,sources,seed,active,isolated=board or isolated,fine=fine,enclosed=enclosed)
    total,visibility=pass_light(lights,False)
    board=pass_light(independent,True)[0] if independent else None
    return State(p,n,total,board),visibility


def slide_sources(lights):
    # Drawer lights ride the carriage, in the room frame. These lights
    # are mounted to primary linear slides, not their nested inserts.
    return [dict(lamp,at=np.asarray(lamp['at'])+lamp['slide']['shift'])
            if 'slide' in lamp else lamp for lamp in lights]


class Motion:
    def __init__(self,base,parts):
        self.closed=base
        self.parts=[p for p in parts if not p.get('transit')]
        self.poses=max((p.get('poses',2) for p in self.parts),default=2)
        if self.poses<2 or 4096%self.poses:
            raise ValueError('Lighting poses must divide the surface atlas into even strips')
        if self.poses>2 and any(p['inside'] or p['cover']!=1 for p in self.parts):
            raise ValueError('Intermediate lighting requires a single moving cover')
        self.owner=covered_vertices(base.p,self.parts)
        self.part=np.zeros(len(base.p),np.int32)
        self.inner=np.zeros(len(base.p),bool)
        for i,k in enumerate(self.parts):
            which=slice(k['first'],k['first']+k['n'])
            self.part[which]=i+1
            self.inner[which]=k['inside']
        # Negative IDs are fixed pieces seen only in the transfer pose.
        # They take part in that solve but need just one set of samples.
        for part in parts:
            if part.get('transit'):
                which=slice(part['first'],part['first']+part['n'])
                self.part[which]=-1
                self.owner[which]=0
        self.opened=None
        self.extended=None

    def geometry(self,initial,inserts=False,fraction=1.):
        x,y=initial.p.copy(),initial.n.copy()
        for part in self.parts:
            if part['inside']!=inserts:
                continue
            s=slice(part['first'],part['first']+part['n'])
            x[s]=transform(part,x[s],True,fraction)
            y[s]=transform(part,y[s],False,fraction)
        return x,y

    def intermediate(self,fraction):
        # Interpolate the seed for diffuse bounces only. Trace direct
        # light and occlusion against the actual hinge position.
        x,y=self.geometry(self.closed,fraction=fraction)
        light=(1-fraction)*self.closed.light+fraction*self.opened.light
        return State(x,y,light,None)

    def solve(self,f,albedo,lights,independent):
        lights,independent=slide_sources(lights),slide_sources(independent)
        self.sources=lights
        self.casting=f
        def pose(initial,inserts,active):
            x,y=self.geometry(initial,inserts)
            return solve(x,y,f,albedo,lights,independent,initial,active)[0]
        # Solve only vertices that can move or become exposed. All other
        # vertices still bounce their resting radiance into the cavity.
        self.opened=pose(self.closed,False,(self.part!=0)|(self.owner!=0))
        transit=self.part<0
        if transit.any():
            self.closed.light[transit]=self.opened.light[transit]
            if self.closed.board is not None:
                self.closed.board[transit]=self.opened.board[transit]
        if self.inner.any():
            self.extended=pose(self.opened,True,self.inner)

    def views(self):
        for state,active in [(self.opened,(self.part!=0)|(self.owner!=0)),
                             (self.extended,self.inner)]:
            if state is None:
                continue
            scene=rtcore_scene.EmbreeScene()
            geo=TriangleMesh(scene,state.p,self.casting)
            yield scene,state.p,state.n,active
            del scene,geo

    def partition(self,charts):
        # Pair a stationary patch only when most of it belongs to one
        # compartment. Never let a corner inside a footprint change a
        # large wall as the lid moves. A paired triangle needs the same
        # owner at all three vertices, including its curved borders.
        ids,vertices=charts.idx,charts.vertex
        count=len(charts)
        high=np.zeros(count,np.uint8)
        low=np.full(count,255,np.uint8)
        covered=self.owner[vertices]
        np.maximum.at(high,ids,covered)
        np.minimum.at(low,ids,np.where(covered==0,255,covered))
        share=np.bincount(ids,covered>0)/np.maximum(np.bincount(ids),1)
        covered=(high==low)&(share>=.499)&(charts.area<.716)
        self.owner[vertices]=np.where(covered[ids],high[ids],0)
        which=np.zeros(count,np.int32)
        which[ids]=self.part[vertices]
        moving=(which>0)|covered
        self.animated=which[moving]
        self.paired=np.zeros(len(self.owner),bool)
        self.paired[vertices[moving[ids]]]=True
        return charts.subset(~moving),charts.subset(moving)

    def directions(self,rest,fraction=1.):
        # Transform a chart and its texel steps as a single rigid body.
        # This makes the UVs identical in all the sample poses.
        end=rest.copy()
        inner=np.zeros(len(rest),bool)
        for i,part in enumerate(self.parts):
            selected=self.animated==i+1
            if not selected.any():
                continue
            inner[selected]=part['inside']
            for column in range(4):
                end[selected,column]=transform(part,rest[selected,column],column==0,fraction)
        return end,inner

    def save(self,path):
        shut,opened,full=self.closed,self.opened,self.extended
        target=np.flatnonzero(self.owner)
        field=np.maximum(opened.light[target],shut.light[target])
        # Retain both sets of UVs for a patch with a moving shadow even
        # if the light at the four *corners* happens to be identical.
        keep=((field-shut.light[target]).max(axis=1)>.008)|self.paired[target]
        exposed=np.zeros((len(shut.p),4),np.uint8)
        exposed[target[keep],:3]=encode(field[keep])
        exposed[target[keep],3]=self.owner[target[keep]]
        exposed.tofile(path.with_suffix('.exposed'))
        opened.light[target]=field
        if opened.board is not None:
            opened.board[target]=np.maximum(opened.board[target],shut.board[target])
        if full is not None:
            # The first position visible behind a cover is the retracted
            # insert. Moving it then uses the fully extended light field.
            inside=self.inner
            shut.light[inside]=opened.light[inside]
            opened.light[inside]=full.light[inside]
            if shut.board is not None:
                shut.board[inside]=opened.board[inside]
                opened.board[inside]=full.board[inside]
        encode(opened.light[self.part>0]).tofile(path.with_suffix('.open'))
        if opened.board is not None:
            powered(opened.light,opened.board).tofile(path.with_suffix('.powered-open'))
