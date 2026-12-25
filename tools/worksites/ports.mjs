// The axes of the plugs come from the source cylinders, but their bases
// can be several centimetres inside or above a facet of the shield.
// Register each one against the original module before it is decimated.
import {Ray,Vector3} from 'three'
import {cablePath} from './loom.mjs'
import {components} from '../islands.mjs'

const shells=new Map([[304,296],[316,307],[319,317]])
const sockets=new Map([[296,[66,126]],[307,[0,92]],[317,[98,119]]])
// Source component to port pairing. The three WETA branches join
// each other, whereas the Quest and Tranquility looms run off the ring.
const branches=new Map([[0,[[4,296,104]]],[314,[[49,307,86],[50,307,85],[51,307,84]]],
  [317,[[1096,317,98],[1098,317,99]]]])
const ports=[],leads=new Map()
export function measurePorts(p,id){
  if(branches.has(id)&&p.getMaterial()?.getName()==='ELC_Base'){
    const pieces=[...components(p)]
    for(const [k,node,i] of branches.get(id)){
      const path=cablePath(pieces[k].vertices,p.getAttribute('POSITION').getArray())
      if(!path)throw Error('Unexpected wire path on '+id+'/'+k)
      leads.set(node+'/'+i,path)
    }
  }
  if(sockets.has(id)&&p.getMaterial()?.getName()==='ELC_Base'){
    const [start,end]=sockets.get(id)
    let i=-1
    for(const {lo,hi} of components(p)){
      i++
      if(i<start||i>end||id===307&&i>=87&&i<=90)continue
      const point=new Vector3().fromArray(lo).lerp(new Vector3().fromArray(hi),.5)
      const axial=id===307&&i<48
      const axis=axial?new Vector3(Math.sign(point.x-9.8),0,0):
        id===317?new Vector3(point.x+4.444,point.y+4.859,0):new Vector3(0,point.y+4.85,point.z)
      ports.push({id,i,axis:axis.normalize(),point,axial})
    }
  }
  const node=shells.get(id)
  if(!node||p.getMaterial()?.getName()!==(id===304?'Node 1':'Node 2_3'))return
  const pos=p.getAttribute('POSITION').getArray(),ix=p.getIndices().getArray()
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3()
  for(const port of ports){
    if(port.id!==node)continue
    const {point,axis}=port
    const ray=new Ray(point.clone().addScaledVector(axis,.12),axis.clone().negate())
    let offset=-Infinity
    for(let j=0;j<ix.length;j+=3){
      a.fromArray(pos,ix[j]*3)
      b.fromArray(pos,ix[j+1]*3)
      c.fromArray(pos,ix[j+2]*3)
      if(!ray.intersectTriangle(a,b,c,false,hit))continue
      const d=hit.sub(point).dot(axis)
      if(d>offset)offset=d
    }
    if(Math.abs(offset)>.075)throw Error('Missing node shield under '+node+'/'+port.i+' at '+offset)
    port.base=point.clone().addScaledVector(axis,offset)
  }
}
export function portLayout(){
  if(ports.length!==172||leads.size!==6)throw Error('Unexpected node connector layout')
  return ports.map(({id,i,base,axis,axial})=>({id,i,point:base.toArray(),axis:axis.toArray(),axial,lead:leads.get(id+'/'+i)}))
}
