import {Matrix3,Vector3} from 'three'

export const service='https://services.swpc.noaa.gov/json/ovation_aurora_latest.json'
export const columns=360,rows=181
export const bins=256
// Typical peak height in km of the green oxygen and blue nitrogen lines.
export const greenHeight=114
export interface Forecast{
  observation:number
  forecast:number
  values:Uint8Array<ArrayBuffer>
}
const DEG=Math.PI/180
const count=columns*rows
export function parseAurora(input:unknown,now=Date.now()):Forecast{
  const data=input as Record<string,unknown>
  const observation=Date.parse(String(data?.['Observation Time']))
  const forecast=Date.parse(String(data?.['Forecast Time']))
  const coords=data?.coordinates
  if(!Number.isFinite(observation)||!Number.isFinite(forecast)||forecast<observation||
    forecast-observation>3*3600_000||observation>now+60_000||now-observation>3*3600_000||
    !Array.isArray(coords)||coords.length!==count)throw Error('No current auroral forecast')
  const values=new Uint8Array(count).fill(255)
  for(const item of coords){
    if(!Array.isArray(item)||item.length!==3)throw Error('Incomplete intensity triple')
    const [lon,lat,v]=item
    if(!Number.isInteger(lon)||lon<0||lon>=columns||!Number.isInteger(lat)||lat< -90||lat>90||
       !Number.isFinite(v)||v<0||v>100)throw Error('Bad auroral data')
    const i=lon+(90-lat)*columns
    if(values[i]!==255)throw Error('Duplicate auroral coordinate')
    values[i]=Math.round(v)
  }
  return {observation,forecast,values}
}

export function bundledForecast(bytes:ArrayBuffer):Forecast{
  if(bytes.byteLength!==count+8)throw Error('Incomplete aurora file')
  const head=new DataView(bytes)
  const values=new Uint8Array(bytes,8)
  return {observation:head.getUint32(0,true)*1000,forecast:head.getUint32(4,true)*1000,values}
}

function basis(longitude:number,latitude:number){
  const a=longitude*DEG,b=latitude*DEG
  const axis=new Vector3(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b))
  const east=new Vector3(-Math.sin(a),Math.cos(a),0)
  const north=axis.clone().cross(east)
  return new Matrix3().set(east.x,north.x,axis.x,east.y,north.y,axis.y,east.z,north.z,axis.z)
}
// These points set the search origins within the polar caps. The forecast
// field determines the radial path of each oval.
export const charts=[basis(-78,80),basis(120,-72)]

export function activity(values:Uint8Array,p:Vector3){
  const x=(Math.atan2(p.y,p.x)/DEG+360)%360
  const y=90-Math.asin(Math.min(1,Math.max(-1,p.z)))/DEG
  const i=Math.floor(x),j=Math.min(179,Math.floor(y))
  const a=j*columns+i,b=j*columns+(i+1)%columns
  const w=x-i,t=y-j
  return (values[a]*(1-w)+values[b]*w)*(1-t)+(values[a+columns]*(1-w)+values[b+columns]*w)*t
}

// For each azimuth estimate the brightest arc and its cross-track spread
// from the one-degree grid. Retain multiple folds in the rendering pass.
export function oval(values:Uint8Array,pole:Matrix3){
  const tmp=new Vector3()
  const center=new Float32Array(bins)
  const spread=new Float32Array(bins)
  const peak=new Float32Array(bins)
  for(let i=0;i<bins;i++){
    const angle=i*2*Math.PI/bins
    const c=Math.cos(angle),s=Math.sin(angle)
    let sum=0,first=0,second=0,brightness=0
    for(let k=2;k<=92;k++){
      const r=k*.5*DEG
      tmp.set(c*Math.sin(r),s*Math.sin(r),Math.cos(r)).applyMatrix3(pole)
      if(Math.abs(tmp.z)<.55)continue
      const z=activity(values,tmp)
      const w=z*z*z*z
      sum+=w
      first+=r*w
      second+=r*r*w
      brightness=Math.max(brightness,z)
    }
    const q=sum?first/sum:20*DEG
    center[i]=q
    spread[i]=Math.sqrt(Math.max(0,sum?second/sum-q*q:0))
    peak[i]=brightness
  }
  const output=new Float32Array(4*bins)
  for(let i=0;i<bins;i++){
    let sum=0,x=0,d=0,peakSum=0
    for(let j=-7;j<=7;j++){
      const k=(i+j+bins)%bins
      const w=Math.exp(-j*j/21)*(.12+Math.min(1,.071*peak[k]))
      sum+=w
      x+=w*center[k]
      d+=w*spread[k]
      peakSum+=w*peak[k]
    }
    output[4*i]=x/sum
    output[4*i+1]=Math.max(1.38*DEG,Math.min(6.7*DEG,d/sum))
    output[4*i+2]=peakSum/sum
    output[4*i+3]=1
  }
  return output
}
