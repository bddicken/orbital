import {DataTexture,FloatType,RGBAFormat} from 'three'

// Atlas coordinates are in pixels of the 1024-square IGOAL source. The
// radial CBMs interrupt both cylinders. Only the strips between them
// carry full panels. The last panel on Nodes 2/3 joins the first at nadir.
export const unityRows=[695,796,900,1005,1005]
export const nodeRows=[30,121,200,288,377]
export const collar=[.118,.178]
export const keeper=[.208,.232]
export const stud=[.5,.273]

// Slots 0..3 are the four tethered corners, 4..5 the two centre studs.
// The grapple, longitudinal strap covers, port blankets and some rail
// bases already occupy these sites. Use one mask for rendering and relief.
const harmony:Record<number,number[]>={15:[1],20:[5],36:[0]}
const tranquility:Record<number,number[]>={
  2:[1,3],4:[2],10:[0,2],18:[1,3],26:[0,2],36:[1,2,3],38:[0,2],
}
export function reserved(node:number,tag:number){
  const list=node===2?harmony[tag]:tranquility[tag]
  return list?.reduce((mask,slot)=>mask|(1<<slot),0)??0
}
const nodeEdges=[21,79,136,193,252,309,367,425,482,541,600,656,717,771,830,889,944,1003]
const sideEdges=[136,194,367,425,598,656,830,889]
const unityEdges=[0,56,92,164,256,350,386,420,513,608,644,683,715,774,866,940,1024]
const unitySide=[92,164,350,386,386,420,607,683,865,940]

function* plates(unity:boolean){
  const rows=unity?unityRows:nodeRows
  const main=unity?unityEdges:nodeEdges,side=unity?unitySide:sideEdges
  for(let row=0;row<(unity?3:4);row++){
    const whole=row<(unity?1:2)
    const xs=whole?main:side
    for(let j=0;j+1<xs.length;j+=whole?1:2){
      const column=whole?j%16:j/2
      const tag=whole?row*16+column:unity?16+(row-1)*5+column:32+4*(row-2)+column
      yield {row,x:xs[j],w:xs[j+1]-xs[j],y:rows[row],h:rows[row+1]-rows[row],tag}
    }
  }
}
export const nodePanels=[...plates(false)]
export const unityPanels=[...plates(true)]

// The shape (circle, square, diamond) and centre of each Unity
// alignment target are independent of the embossed panel grid.
const targets=[
  [23,722,19,1],[968,722,19,1],[905,730,19,1],[467.5,745.5,24,1],[560.5,745.5,24,1],
  [289,750,9.5,0],[316,767,13,2],[996,767,13,2],[28,774,15,0],
  [65,819,9.5,0],[448,819.5,9.5,0],[580,819.5,9.5,0],[964,819.5,9.5,0],
  [129,872,19,1],[647,872,19,1],[905,872,19,1],[369.5,884.5,13,2],[402.5,940.5,13,2],
  [647,947,19,1],[369.5,976.5,13,2],[904.5,977.5,12,1],[333.5,980.5,11,1],
  [790.5,81,18,0],[838,95,18,0],[662,115,18,0],[908.5,146,18,0],[610,178,18,0],
  [935.5,189.5,13,0],[949,271,11,0],[928,285,11,0],[937,321.5,11,0],[912.5,329,11,0],
  [876,395.5,13,0],[695,412,18,0],[828,418,18,0],[742.5,425,18,0],
]

// Leave room for the optical targets and avoid the middle pair of
// screws. Prefer the same end of the sheet until a decal occupies it.
function stampY(x:number,y:number,w:number,h:number){
  const cx=x+w*.5
  for(const fraction of [.176,.824,.298,.702]){
    const cy=y+fraction*h
    if(!targets.some(([u,v,r,kind])=>{
      const a=Math.max(0,Math.abs(u-cx)-7.1),b=Math.max(0,Math.abs(v-cy)-2.2)
      const gap=kind===2?(a+b)*Math.SQRT1_2:kind===1?Math.max(a,b):Math.hypot(a,b)
      return gap<r+1
    }))return fraction
  }
  return -1
}

export function panelTable(unity:boolean){
  const data=new Float32Array(1024*(unity?12:4)*4)
  for(const {row,x,w,y,h,tag} of unity?unityPanels:nodePanels){
    const skip=unity?stampY(x,y,w,h):reserved(2,tag)+64*reserved(3,tag)
    for(let i=x;i<x+w;i++)data.set([x,w,tag,skip],4*(row*1024+i))
  }
  if(unity){
    // A lookup cell may touch both a diamond and a circle. Selecting
    // by centre alone cuts the corners off the larger target.
    for(let i=0;i<4096;i++){
      const x=8+16*(i%64),y=8+16*Math.floor(i/64)
      let slot=4096+i
      for(const marker of targets){
        const [u,v,r,kind]=marker
        const a=Math.max(0,Math.abs(u-x)-8),b=Math.max(0,Math.abs(v-y)-8)
        const gap=kind===2?(a+b)*Math.SQRT1_2:kind===1?Math.max(a,b):Math.hypot(a,b)
        if(gap>r+2.4)continue
        data.set(marker,4*slot)
        slot+=4096
      }
    }
  }
  const t=new DataTexture(data,1024,unity?12:4,RGBAFormat,FloatType)
  t.needsUpdate=true
  return t
}
