"""A tied bundle with three progressively softer bends below the elastic."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from mesh import loft,merge
from outfit import smooth

pivots=np.array([[1,4,-121],[1,-68,-137],[0,-156,-145],[2,-249,-139]])*.001


def joints(rig,model):
    parent='head'
    origin=model.heads['head']+[0.,.054,.009]
    for i,(p,q) in enumerate(zip(pivots,pivots[1:])):
        name='tail'+str(i)
        rig.index[name]=len(rig.joints)
        rig.joints.append(dict(name=name,parent=parent,p=(origin+p).tolist(),end=(origin+q).tolist()))
        parent=name
    rig.map=np.pad(rig.map,((0,0),(0,3)))


def gather(rig,scalp,strands):
    # Determine the bound sections by connectivity. A position test alone
    # catches hair at the nape and pulls it off the head during a turn.
    g=scalp.g
    a=g.faces.ravel()
    b=np.roll(g.faces,-1,axis=1).ravel()
    n=len(g.points)
    graph=csr_matrix((np.ones(len(a)),(a,b)),shape=(n,n))
    _,labels=connected_components(graph,directed=False)
    p=g.points-scalp.o
    long=np.isin(labels,np.unique(labels[(p[:,1]<-.137)|(p[:,2]<-.133)]))
    tree=cKDTree(g.points)

    def apply(geometry,take):
        weights=geometry.weights
        h=(geometry.points-scalp.o)[:,1]
        for i,(span,pivot) in enumerate(zip([.052,.117,.163],pivots)):
            w=smooth((pivot[1]-h)/span+.43)*take
            weights*=1-w[:,None]
            weights[:,rig.index['tail'+str(i)]]=w
    apply(g,long)
    apply(strands,long[tree.query(strands.points)[1]])

    # Wind three overlapping loops of elastic around the gathered base.
    rings=[]
    colours=[]
    for i in [-1,0,1]:
        t=np.linspace(0,2*np.pi,49)
        loops=[]
        for a in np.linspace(0,2*np.pi,10):
            r=.0201+.00263*np.cos(a)+.00051*np.sin(3*t+.41*i)
            y=.011+.00431*i+.00245*np.sin(a)-.0026*np.sin(t)-.00136*i*np.cos(t)
            loops.append(np.column_stack([.0019+r*np.cos(t),y,-.119+r*.892*np.sin(t)]))
        grid=np.stack(loops)[:,:-1]+scalp.o
        bands=rig.rigid('head',grid.shape[0]*grid.shape[1]).reshape(*grid.shape[:2],-1)
        rings.append(loft(grid,bands))
        color=[.018,.031,.042] if i else [.056,.148,.156]
        colours.append(np.broadcast_to(color,rings[-1].points.shape))
    return merge(*rings),dict(color=np.vstack(colours),rough=.897,two=True)
