import {decodeFieldValues,parseFields,parseGrid,parseIdx,parseProduct,splitMessages,
  type IdxRecord} from '@azohra/meteo.grib'
import {releaseBuffer} from '../buffers'
import {nx,ny,packField,packConvection,packHaze,runFor} from './source'

type Product=[variable:string,level:string,category:number,parameter:number,surface:number,discipline?:number]
const products:Product[]=[
  ['LCDC','low cloud layer',6,3,214],
  ['MCDC','middle cloud layer',6,4,224],
  ['HCDC','high cloud layer',6,5,234],
  ['TMP','surface',0,0,1],
  ['UGRD','10 m above ground',2,2,103],
  ['VGRD','10 m above ground',2,3,103],
  ['SNOD','surface',1,11,1],
  ['ICEC','surface',2,0,1,10],
]
const convective:Product[]=[
  ['TCDC','convective cloud layer',6,1,244],
  ['PRES','convective cloud top level',3,0,243],
  ['PRES','convective cloud bottom level',3,0,242],
  ['HGT','tropopause',3,5,7],
]

export function ranges(index:string,t:number,fields=products){
  const records=parseIdx(index)
  const forecast=runFor(t).lead+' hour fcst'
  return fields.map(([variable,level])=>{
    const row=records.find(f=>f.variable===variable&&f.level===level&&f.forecast===forecast)
    if(!row||!row.length||row.length>2_400_000)throw Error('Missing weather range')
    return row
  })
}
function forecastField(bytes:Uint8Array,t:number){
  const [field]=parseFields(splitMessages(bytes)[0])
  const grid=parseGrid(field.section3)
  const product=parseProduct(field.section4)
  const info=field.identification
  const start=Date.UTC(info.year,info.month-1,info.day,info.hour,info.minute,info.second)
  const {cycle,lead}=runFor(t)
  if(grid.kind!=='latlon'||grid.ni!==nx||grid.nj!==ny+1||grid.scanningMode!==0||
     grid.longitudeOfFirstGridPoint!==0||grid.latitudeOfFirstGridPoint!==90||
     grid.iDirectionIncrement!==.25||grid.jDirectionIncrement!==.25||
     info.centre!==7||start!==cycle)throw Error('Unexpected forecast grid or cycle')
  return {field,product,lead}
}
function read(bytes:Uint8Array,t:number,[variable,,category,parameter,surface,discipline=0]:Product){
  const {field,product,lead}=forecastField(bytes,t)
  if(product.forecastTime!==lead||product.indicatorOfUnitOfTimeRange!==1||
     field.discipline!==discipline||product.productDefinitionTemplateNumber!==0||product.parameterCategory!==category||
     (surface===103&&product.scaledValueOfFirstFixedSurface!==10)||
     product.parameterNumber!==parameter||product.typeOfFirstFixedSurface!==surface)
    throw Error('Unexpected GFS product')
  const values=decodeFieldValues(field).values
  // Ocean points without a snow-depth estimate carry the 9999 m sentinel.
  // Remove it before computing any averages along the coastline.
  if(variable==='SNOD')for(let j=0;j<values.length;j++)if(values[j]===9999)values[j]=0
  return values
}

async function inventory(url:string){
  const res=await fetch(url+'.idx',{signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error('Weather index unavailable')
  return res.text()
}

async function record(url:string,row:IdxRecord){
  // Read only one indexed GRIB message. Cancel immediately if an
  // intermediary ignores Range and sends the whole forecast instead.
  const end=row.offset+row.length!-1
  const res=await fetch(url,{headers:{Range:'bytes='+row.offset+'-'+end},signal:AbortSignal.timeout(42000)})
  if(res.status!==206||Number(res.headers.get('Content-Length'))!==row.length){
    await res.body?.cancel()
    throw Error('No bounded weather response')
  }
  return new Uint8Array(await res.arrayBuffer())
}

// A single inventory serves both groups. Keep their decoding and
// cache entries independent so a missing auxiliary field is harmless.
export function forecastRun(t:number){
  const {url}=runFor(t)
  let index:Promise<string>|undefined
  const group=async(fields:Product[])=>ranges(await (index??=inventory(url)),t,fields)
  return {
    layers:async()=>{
      // The eight fields arrive independently. Pack each straight into its
      // channel, without pinning eight 8 MiB grids until the last reply.
      const rows=await group(products),pixels=new Uint8Array(nx*ny*8)
      await Promise.all(rows.map(async(row,i)=>{
        const field=read(await record(url,row),t,products[i])
        try{packField(pixels,field,i)}finally{releaseBuffer(field.buffer)}
      }))
      return pixels
    },
    convection:async()=>{
      // Cloud cover must be sampled with its pressure and height fields.
      const rows=await group(convective)
      const fields=await Promise.all(rows.map(async(row,i)=>read(await record(url,row),t,convective[i])))
      try{return packConvection(fields)}finally{for(const field of fields)releaseBuffer(field.buffer)}
    },
  }
}

export function hazeRange(index:string,t:number){
  const forecast=runFor(t).lead+' hour fcst'
  const row=parseIdx(index).find(r=>r.variable==='AOTK'&&r.level==='entire atmosphere'&&r.forecast===forecast&&
    r.qualifier?.startsWith('aerosol=Total aerosol:')&&r.qualifier.endsWith('aerosol_wavelength >=5.45e-07,<=5.65e-07'))
  if(!row||!row.length||row.length>2_400_000)throw Error('Missing visible aerosol range')
  return row
}

export function hazeData(bytes:Uint8Array,t:number){
  const {field,product,lead}=forecastField(bytes,t)
  // The decoder reports only the common header for GRIB template 4.48.
  // Check the species, wavelength interval (545–565 nm), time and whole
  // atmospheric column in section 4 before accepting an optical depth.
  const p=field.section4
  const view=new DataView(p.buffer,p.byteOffset,p.byteLength)
  if(field.discipline!==0||product.productDefinitionTemplateNumber!==48||product.parameterCategory!==20||
     product.parameterNumber!==102||p.length!==58||view.getUint16(11)!==62000||
     p[24]!==7||p[25]!==9||view.getUint32(26)!==545||p[30]!==9||view.getUint32(31)!==565||
     p[41]!==1||view.getUint32(42)!==lead||p[46]!==10)throw Error('Unexpected GEFS aerosol product')
  const values=decodeFieldValues(field).values
  try{return packHaze(values)}finally{releaseBuffer(values.buffer)}
}

export async function downloadHaze(t:number){
  const {chemistry}=runFor(t)
  const row=hazeRange(await inventory(chemistry),t)
  return hazeData(await record(chemistry,row),t)
}

