import {DataTexture} from 'three'

// The eight gores and the end band of the PMA share one 1024-square
// atlas. Give each 8 px cell a reference to its local marking so that a
// close view needs one lookup, independent of the number of targets.
const discs=[
  [59,118,9],[211,197,5],[239,143,6],[323,129,9],[333,67,6],
  [402,172,6],[502,169,6],[562.5,71.5,4.5],[659,38,5],[685.5,129.5,8.5],[711,88,7],
  [78,415,9],[88,338,9],[119,381,7],[209,332,6],[355,285,7],
  [383,387,5],[421,292,7],[439,377,7],[488,290,4],[777,348,5],
  [25,979,8],[113,980,10],[275,934,5],[419,978,7],[538,929,8],
  [571,981,8],[624,981,8],[906,907,8],
]
const pads=[
  [34,91],[37,151],[83,91],[84,151],[151,73],[151,175],[280,91],[330,91],
  [549,210],[686,210],[998,43],[998,90],[162,318],[162,365],[351,319],[482,319],
  [51,958],[51,1003],[150,958],[150,1003],[257,912],[257,957],[375,958],[375,1003],
  [440,958],[440,1003],[512,894],[512,974],[597,958],[597,1003],[680,958],[680,1003],
  [785,958],[785,1003],[937,958],[937,1003],
]
// Label orientation follows the UV island, including the inverted pair.
const tags=[
  [143,22,4],[336,24,4],[378,208,3],[670,188,3],
  [999,148,6],[739,378,5],[315,294,5],[36,390,5],
  [110,945,3],[195,896,3],[349,934,3],[478,1000,3],[626,934,3],[986,934,3],
]

export function adapterMarks(){
  const size=128
  const data=new Uint8Array(size*size*4)
  const put=(u:number,v:number,r:number,kind:number,w=r,h=r)=>{
    for(let i=Math.max(0,Math.floor((u-w-1)/8));i<=Math.min(size-1,(u+w+1)/8);i++){
      for(let j=Math.max(0,Math.floor((v-h-1)/8));j<=Math.min(size-1,(v+h+1)/8);j++){
        // Half-texel offsets relative to the cell origin.
        data.set([128+2*(u-i*8),128+2*(v-j*8),2*r,kind],(j*size+i)*4)
      }
    }
  }
  for(const [x,y,r] of discs)put(x,y,r,1)
  for(const [x,y] of pads)put(x,y,y<850?9:8,2)
  for(const [x,y,k] of tags)put(x,y,22,k,k<5?23:8,k<5?8:23)
  put(827.5,379.5,37.5,7)
  const map=new DataTexture(data,size,size)
  map.needsUpdate=true
  return map
}
