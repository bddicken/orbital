import sheet from './hull-print.json'

export function printRect(key:keyof typeof sheet.rects){
  const [x,y,w,h]=sheet.rects[key]
  return [x/sheet.width,y/sheet.height,w/sheet.width,h/sheet.height]
}

export const printGrid=[sheet.width/256,sheet.height/48]
export const printAsset=(limited:boolean)=>limited?sheet.small:sheet.full

// Trim boxes in the original material's UV layout. These units stay fixed
// when the base maps are resized. Turns are clockwise quarter rotations.
type Mark=[keyof typeof sheet.rects,number,number,number,number,number?,number?]
type Layout=[number,...Mark[]]
const foil=1, stencil=2, flag=3
const poisk:Mark[]=[
  ['poisk',52,216.5,139.5,246.5,0,foil],
  ['roscosmos',23.5,179.6,62.4,207.5,0,foil],
  ['ru',76.6,177,114.5,202.8,0,flag],
  ['rkk',132,175.5,170.5,203.5,0,foil],
]
const rassvet:Layout=[768,
  ['rassvet',344,27,475,56.5,2,foil],
  ['rkk',351,57,391.5,85,2,foil],
  ['roscosmos',415,57,455,85,2,foil],
  ['rkk',128.5,111.4,155.7,149.6,3,foil],
  ['roscosmos',128.5,153.5,155.7,191.5,3,foil],
  ['ru',128.7,193.8,155.6,232.1,3,flag],['ru',398,198.2,437.7,226.3,2,flag],
  ['era1',131.5,250.9,140.7,290.7,3],['era2',139,17.6,148.1,57.4,3],
  ['pvgf',104.5,52.7,113.7,78.4,3],['spares',131.5,298.8,140.7,338.6,3],
  ['uk1',381.5,327.3,390.5,362.7,1],['uk2',388,262.8,397.2,298.2,1],
  ['uk4',476.5,275.5,512,284.7,2],['uk5',440.6,368.6,475.9,377.6],
  ['sh2',67.8,334,77,369.5,3],['sh3',476.5,343.8,512,353],
  ['fp',196,361,215.7,369.4,2],
]
const marks:Record<string,Layout>={
  PMM:[768,['asi',451.4,421,515.6,468.5],['nasa',424.5,329.6,515.5,420.3]],
  'Node 2_3':[1024,
    ['nasa',295,417,411,536],['asi',196,407,281,465],
    ['esa',224,468.5,276.5,520.5,1],['esaType',220,520.5,280,602,1],
  ],
  Columbus:[768,
    ['esa',662,339,758,435,1],['esaType',715,209,767.6,332,1],
    ['columbus',737,14,766,193,1],
  ],
  JEM_PM:[1024,['japan',888.5,886,1023,1020]],
  USLab:[1024,['nasa',905,913,1015,1008]],
  Airlock:[768,['nasa',533,492,615,563]],
  MLM:[1536,
    ['nauka',795,717,887,744,0,foil],
    ['ru',796,751,825,772,0,flag],['agency',826,751,858,772,0,foil],
    ['rkk',858,751,888,772,0,foil],['mlm',480,911,572,925,2],
  ],
  'Node.MRM2':[768,
    ['ethernet',68.5,154.8,123.5,163.3,2],['ethernet',125.6,280.8,180.4,289.3,2],
    ['na1',262.8,280.9,282.4,289.3,2],['na2',559.8,280.9,579.5,289.3,2],
    ['na3',658,280.9,677.7,289.3,2],['na4',190.1,280.9,209.7,289.3,2],
    ['bk',223.1,280.9,247.2,289.3,2],['bk',446.6,258.4,470.6,266.7,2],
    ['low',235,63.4,243.5,104.7,1],['high',301,63.4,309.5,104.7,1],
    ['ao',128.5,76.8,164,85.2,2],['acr',262,15.3,270.4,56.6,3],
    ['arr',197.6,340,205.9,393.4,1],['btp',723.4,347.6,731.6,373.9,3],
    ['mm',226.8,352,235.2,378.5,1],['ck',90.4,361,111.4,369.5],
    ...poisk,...poisk.map(([key,x,y,r,b,t,k]):Mark=>
    [key,x+(key==='poisk'?356.25:357.75),y,r+(key==='poisk'?356.25:357.75),b,t,k])],
  'Node.MRM1':rassvet,'Node.MLM1':rassvet,
  'Russian Docking Module':[768,
    ['prichal',.5,549,108.5,585],['agency',28,471,81,511],['ru',27.7,434,81.1,469.5,0,flag],
    ['rkk',27.5,514,81.3,550,0,foil],
  ],
  'Zvezda.SM':[1024,
    ['rka',125.5,468.3,153.5,485,0,foil],
    ['zvezda',150,497.8,237,519.4,0,stencil],['zvezda',559,497.8,646,519.4,0,stencil],
    ['ru',235.9,412,270.5,435.3,0,flag],['ru',645.6,414.5,680,438,0,flag],
    ['energia',235.8,436.3,270.5,460.8,0,foil],['energia',645,481,679,504.3,0,foil],
  ],
  Zarya:[1024,
    ['ru',357,173.4,401.5,240.4,3],['us',357,245.5,401.5,312.4,3],
    ['fgb',397,479,487,515],['fgb',381,61,422,150,3],
    ['pma',102,708,154,742],['pmaSide',608,352,697,378],
    ['cm',286,683,329,718],['sh',380,353,420,439],['cmSh',294,930,330,1002],
    ['sector0',145,1,237,16.5],['sector1',145,17,237,32.5],
    ['sector2',145,33,237,48.5],['sector3',145,49,237,64.5],
  ],
}

// Uniforms use no extra sampler slots on materials that are already
// close to the WebGL limit. Each sign takes a source transform, a
// destination rectangle and a pair of flags.
export const maxSigns=Math.max(...Object.values(marks).map(a=>a.length-1))
export function printLayout(material:string){
  const layout=marks[material]
  if(!layout)return
  const [size,...items]=layout
  const boxes=new Float32Array(4*maxSigns)
  const images=new Float32Array(4*maxSigns)
  const options=new Float32Array(4*maxSigns)
  items.forEach(([key,x,y,r,b,turn=0,kind=0],i)=>{
    const [,,w,h]=sheet.rects[key]
    boxes.set([x/size,y/size,size/(r-x),size/(b-y)],4*i)
    images.set(printRect(key),4*i)
    options.set([turn,kind,w,h],4*i)
  })
  return {
    uPrintCount:{value:items.length},uPrintBoxes:{value:boxes},
    uPrintImages:{value:images},uPrintOptions:{value:options},
  }
}
