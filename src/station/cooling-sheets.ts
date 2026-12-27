// The FGB and MLM radiators are split into separate charts on the same
// atlas as their cloth-covered tanks. Bounds are in 1024ths of the image.
// A negative length means the local axial and circumferential coordinates
// are exchanged in the unwrap. The shader works in metres on every sheet.
type Sheet=[number,number,number,number,number,number]
type Hull={element:number,sheets:Sheet[]}
export const coolingHulls:Record<string,Hull>={
  Zarya:{element:572,sheets:[
    [4,213.87,230.52,281.38,4.115,1.225],
    [4,289.38,230.52,356.88,4.115,1.225],
    [4,364.89,230.52,432.39,4.115,1.225],
    [4,440.64,230.52,507.90,4.115,1.225],
    [4,19.10,143.26,89.36,2.531,1.276],
    [160.27,66.61,230.52,205.62,-2.531,1.276],
    [238.77,96.36,377.79,166.62,2.531,1.276],
    [239.02,15.85,378.29,85.86,2.531,1.276],
    [238.77,174.87,351.78,308.88,2.057,2.442],
    [238.77,319.13,375.79,432.39,-2.057,2.495],
  ]},
  MLM:{element:252,sheets:[
    [4.04,580.32,117.74,939.4,-4.10,1.30],
    [130.57,582.31,225.72,939.4,-4.10,1.088],
    [232.95,739.41,395.28,882.04,-2.102,2.39],
  ]},
  'Node.MLM1':{element:263,sheets:[
    [20.39,975.01,162.01,1006.42,1.799,.398],
  ]},
}
export const maxCoolFaces=Math.max(...Object.values(coolingHulls).map(h=>h.sheets.length))

export function coolingSheets(name:string){
  const {element,sheets}=coolingHulls[name]??{element:0,sheets:[]}
  const faces=new Float32Array(4*maxCoolFaces),spans=new Float32Array(2*maxCoolFaces)
  for(const [i,[u,v,endU,endV,length,breadth]] of sheets.entries()){
    faces.set([u,v,endU,endV],4*i)
    spans.set([length,breadth],2*i)
  }
  return {
    uCoolElement:{value:element},uCoolCount:{value:sheets.length},
    uCoolFaces:{value:faces},uCoolSpan:{value:spans},
  }
}
