import type {Document,Primitive} from '@gltf-transform/core'

interface Cell{
  faces:number[]
  minX:number
  minY:number
  minZ:number
  maxX:number
  maxY:number
  maxZ:number
}

// Group index triples after vertex-cache optimisation. A cell contains
// whole triangles, including those crossing its grid boundaries. Its
// bounds include all three corners, in the exact exported coordinates.
// Large walls go in a separate range so a single wall cannot inflate
// the bounds of every clip, keycap and cable near its centre.
function partition(p:Primitive,scale:number,cellSize:number){
  const index=p.getIndices()
  if(!index||index.getCount()<18000||['instrumentGlass','film','oil','window','visor'].includes(p.getMaterial()!.getName()))return
  const pos=p.getAttribute('POSITION')!
  const a=pos.getArray(),faces=index.getArray()
  if(!(a instanceof Int16Array)||!pos.getNormalized()||!faces)return
  const step=cellSize*32767/scale
  const inv=1/(3*step)
  const cells=new Map<number,Cell>()
  for(let i=0;i<faces.length;i+=3){
    const j=faces[i]*3,k=faces[i+1]*3,l=faces[i+2]*3
    const x0=a[j],x1=a[k],x2=a[l]
    const y0=a[j+1],y1=a[k+1],y2=a[l+1]
    const z0=a[j+2],z1=a[k+2],z2=a[l+2]
    const xlo=Math.min(x0,x1,x2),xhi=Math.max(x0,x1,x2)
    const ylo=Math.min(y0,y1,y2),yhi=Math.max(y0,y1,y2)
    const zlo=Math.min(z0,z1,z2),zhi=Math.max(z0,z1,z2)
    const wide=Math.max(xhi-xlo,yhi-ylo,zhi-zlo)>step*.715
    const x=Math.floor((x0+x1+x2)*inv),y=Math.floor((y0+y1+y2)*inv),z=Math.floor((z0+z1+z2)*inv)
    const id=wide?-1e8:(z*128+y)*128+x
    let cell=cells.get(id)
    if(!cell){
      cell={faces:[],minX:xlo,minY:ylo,minZ:zlo,maxX:xhi,maxY:yhi,maxZ:zhi}
      cells.set(id,cell)
    }
    cell.faces.push(faces[i],faces[i+1],faces[i+2])
    cell.minX=Math.min(cell.minX,xlo)
    cell.minY=Math.min(cell.minY,ylo)
    cell.minZ=Math.min(cell.minZ,zlo)
    cell.maxX=Math.max(cell.maxX,xhi)
    cell.maxY=Math.max(cell.maxY,yhi)
    cell.maxZ=Math.max(cell.maxZ,zhi)
  }
  if(cells.size<2)return
  // Meshopt deduplicates the indices of pieces with identical
  // topology, even on opposite walls. Their spatial order can differ.
  // Sorting one in place must not invalidate another's section boxes.
  const shared=index.listParents().some(other=>other!==p&&other.propertyType==='Primitive')
  const sorted=shared?index.clone():index
  const dst=sorted.getArray()!
  // Preserve triangle order inside each section. Adjacent sections
  // have consecutive index ranges, so visible runs share one draw.
  const sections:number[]=[]
  let offset=0
  for(const key of [...cells.keys()].sort((a,b)=>a-b)){
    const {faces:local,minX,minY,minZ,maxX,maxY,maxZ}=cells.get(key)!
    dst.set(local,offset)
    sections.push(local.length,minX,minY,minZ,maxX,maxY,maxZ)
    offset+=local.length
  }
  if(offset!==faces.length)throw Error('Incomplete interior partitions')
  p.setIndices(sorted).setExtras({...p.getExtras(),sections})
}

export function sections(doc:Document){
  for(const node of doc.getRoot().listNodes()){
    const {id,bay}=node.getExtras()
    if(!id&&!bay)continue
    const scale=Math.max(...node.getScale())
    // In the small spherical node, rack-sized cells group the cargo,
    // hatch and adjacent controls together even at arm's length. Four
    // cells across a port let a turn discard the fittings to either side.
    const cellSize=id==='prichal'?.314:.617
    for(const p of node.getMesh()?.listPrimitives()??[])partition(p,scale,cellSize)
  }
}
