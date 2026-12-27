// The public geostationary mosaic is time-stamped at three-hour intervals.
// Request each hemisphere by that exact time so a cache rollover can never
// leave the two sides of the planet on different observations.
export const interval=3*3600_000
export const service='https://view.eumetsat.int/geoserver/mumi/ows?service=WMS&version=1.3.0&request='
export const bundledTime=Date.parse('2026-12-24T09:00:00Z')
export const nx=1440,ny=720
export const thermalUrl=(east:boolean,t:number,size:number)=>service+
  'GetMap&layers=worldcloudmap_ir108&styles=&format=image/jpeg&crs=EPSG:4326&bbox=-90,'+
  (east?'0,90,180':'-180,90,0')+'&width='+size+'&height='+size+'&time='+new Date(t).toISOString().replace('.000','')

export function observationTime(xml:string,now=Date.now()){
  const layer=xml.split('</Layer>').find(s=>s.includes('<Name>worldcloudmap_ir108</Name>'))
  const tag=layer?.match(/<Dimension\b[^>]*name="time"[^>]*>/)?.[0]
  const time=Date.parse(tag?.match(/\bdefault="([^"]+)"/)?.[1]??'')
  if(!Number.isFinite(time)||time%interval||time>now+60_000||time<now-48*3600_000)throw Error('Missing recent infrared image')
  return time
}

export function runFor(t:number){
  // Leave a full model cycle for distribution. f006 and f009 are available
  // as soon as the corresponding satellite images are published.
  const cycle=2*interval*Math.floor(t/(2*interval)-1)
  const lead=(t-cycle)/3600_000
  const d=new Date(cycle).toISOString()
  const day=d.slice(0,10).replaceAll('-','')
  const hour=d.slice(11,13)
  const url=`https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.${day}/${hour}/atmos/gfs.t${hour}z.pgrb2.0p25.f00${lead}`
  const chemistry=`https://noaa-gefs-pds.s3.amazonaws.com/gefs.${day}/${hour}/chem/pgrb2ap25/gefs.chem.t${hour}z.a2d_0p25.f00${lead}.grib2`
  return {cycle,lead,url,chemistry}
}

// Same orientation and cell centres as the GFS fields. A logarithmic
// byte keeps fine steps in clear air while leaving room for dust and smoke.
export const clearDepth=.05
export function hazeByte(depth:number){
  return Math.min(255,Math.round(Math.log2(1+32*depth)*(255/8)))
}
export function packHaze(values:Float64Array){
  if(values.length!==nx*(ny+1)||!values.every(v=>v>=0&&v<=32))throw Error('Invalid aerosol grid')
  const data=new Uint8Array(nx*ny)
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=(x+nx/2)%nx
    const j=y*nx+i,k=y*nx+(i+1)%nx
    data[y*nx+x]=hazeByte((values[j]+values[k]+values[j+nx]+values[k+nx])*.25)
  }
  return data
}

// Invert the lower two layers of the US Standard Atmosphere. This is
// pressure altitude in km, not a local sounding or a height above land.
export function pressureAltitude(pa:number){
  return pa>=22632?44.3308*(1-(pa/101325)**.190263):11-6.34162*Math.log(pa/22632)
}

// Store convective cover and the two pressure altitudes premultiplied
// by its square root. Interpolation at the edge of a storm should fade
// coverage without dragging the top down to the surface. The fourth
// channel is independent, including over completely clear columns.
export function packConvection(fields:Float64Array[]){
  if(fields.length!==4||fields.some(f=>f.length!==nx*(ny+1)))throw Error('Incomplete convection grid')
  const [cover,top,base,limit]=fields
  const data=new Uint8Array(nx*ny*4)
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=(x+nx/2)%nx,j=y*nx+i,k=y*nx+(i+1)%nx
    let weight=0,high=0,low=0,tropopause=0
    for(const p of [j,k,j+nx,k+nx]){
      const c=cover[p],t=top[p],b=base[p],h=limit[p]
      if(!(c>=-.01&&c<=100.01&&h>=2000&&h<=25000))throw Error('Invalid convection field')
      tropopause+=h
      // GFS marks absent pressure levels with 9999 Pa. An isolated
      // fraction of cloud can be reported even when both are absent.
      if(t===9999||b===9999)continue
      if(!(t>=2500&&t<=b&&b<=112000))throw Error('Invalid cloud pressure')
      if(c<=0)continue
      weight+=c
      high+=c*pressureAltitude(t)
      low+=c*pressureAltitude(b)
    }
    const at=4*(y*nx+x)
    const confidence=Math.min(255,Math.round(255*Math.sqrt(weight/400)))
    data[at]=confidence
    if(weight){
      data[at+1]=Math.round(confidence*Math.min(1,Math.max(0,high/(weight*20))))
      data[at+2]=Math.round(confidence*Math.min(1,Math.max(0,low/(weight*8))))
    }
    data[at+3]=Math.min(255,Math.round(tropopause*255/80000))
  }
  return data
}

// Paired meteorological data are either both available or neither is used.
// Longitude 0 is column 0 in GFS, -180 is the left edge of the texture.
// Average the four surrounding grid points at each quarter-degree texel centre.
export function packField(pixels:Uint8Array,a:Float64Array,c:number){
  if(a.length!==nx*(ny+1))throw Error('Incomplete weather grid')
  const toByte=(v:number)=>Math.min(255,Math.max(0,Math.round(v)))
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=(x+nx/2)%nx
    const j=y*nx+i,k=y*nx+(i+1)%nx
    const value=(a[j]+a[k]+a[j+nx]+a[k+nx])*.25
    const bad=c<3?value<-.01||value>100.01:c===3?value<140||value>375:c<6?Math.abs(value)>150:
      c===6?value<0||value>32:value<0||value>1.001
    if(!Number.isFinite(value)||bad)throw Error('Weather value outside expected range')
    const index=nx*y+x
    if(c<4)pixels[4*index+c]=c===3?toByte((value-205)*2):toByte(value*255/100)
    // RG is 10 m wind in m/s. BA is snow depth (sqrt of metres)
    // and fractional ice cover. Avoid treating model snow as a mask.
    else pixels[4*nx*ny+index*4+c-4]=c<6?toByte(128+value*3):
      c===6?toByte(Math.sqrt(value/1.5)*255):toByte(value*255)
  }
}

export function pack(fields:Float64Array[]){
  if(fields.length!==8)throw Error('Incomplete weather grid')
  const pixels=new Uint8Array(nx*ny*8)
  fields.forEach((field,i)=>packField(pixels,field,i))
  return pixels
}
