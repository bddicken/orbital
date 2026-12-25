import {decodeFieldValues,parseFields,parseGrid,parseIdx,parseProduct,splitMessages,
  type IdxRecord} from '@azohra/meteo.grib'
import {nx,ny,pack,runFor} from './source'

const products=[
  ['LCDC','low cloud layer',3,214],
  ['MCDC','middle cloud layer',4,224],
  ['HCDC','high cloud layer',5,234],
  ['TMP','surface',0,1],
  ['UGRD','10 m above ground',2,103],
  ['VGRD','10 m above ground',3,103],
  ['SNOD','surface',11,1],
  ['ICEC','surface',0,1],
] as const

export function ranges(index:string,t:number){
  const records=parseIdx(index)
  const forecast=runFor(t).lead+' hour fcst'
  return products.map(([variable,level])=>{
    const row=records.find(f=>f.variable===variable&&f.level===level&&f.forecast===forecast)
    if(!row||!row.length||row.length>2_400_000)throw Error('Missing weather range')
    return row
  })
}
function read(bytes:Uint8Array,t:number,band:number){
  const [field]=parseFields(splitMessages(bytes)[0])
  const grid=parseGrid(field.section3)
  const product=parseProduct(field.section4)
  const info=field.identification
  const wind=band===4||band===5
  const category=band<=2?6:band===3?0:band===6?1:2
  const start=Date.UTC(info.year,info.month-1,info.day,info.hour,info.minute,info.second)
  const {cycle,lead}=runFor(t)
  if(grid.kind!=='latlon'||grid.ni!==nx||grid.nj!==ny+1||grid.scanningMode!==0||
     grid.longitudeOfFirstGridPoint!==0||grid.latitudeOfFirstGridPoint!==90||
     grid.iDirectionIncrement!==.25||grid.jDirectionIncrement!==.25||
     info.centre!==7||start!==cycle||product.forecastTime!==lead||product.indicatorOfUnitOfTimeRange!==1||
     field.discipline!==(band===7?10:0)||product.productDefinitionTemplateNumber!==0||product.parameterCategory!==category||
     (wind&&product.scaledValueOfFirstFixedSurface!==10)||
     product.parameterNumber!==products[band][2]||product.typeOfFirstFixedSurface!==products[band][3])
    throw Error('Unexpected GFS product')
  const values=decodeFieldValues(field).values
  // Ocean points without a snow-depth estimate carry the 9999 m sentinel.
  // Remove it before computing any averages along the coastline.
  if(band===6)for(let j=0;j<values.length;j++)if(values[j]===9999)values[j]=0
  return values
}

export function fieldData(t:number,messages:Uint8Array[]){
  return pack(messages.map((message,i)=>read(message,t,i)))
}

export async function downloadForecast(t:number){
  const {url}=runFor(t)
  const res=await fetch(url+'.idx',{signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error('Weather index unavailable')
  const rows=ranges(await res.text(),t)
  const get=async(row:IdxRecord)=>{
    const end=row.offset+row.length!-1
    // The full GRIB2 file is over half a gigabyte. Only read eight small
    // records and cancel immediately if an intermediary ignores Range.
    const res=await fetch(url,{headers:{Range:'bytes='+row.offset+'-'+end},signal:AbortSignal.timeout(42000)})
    if(res.status!==206||Number(res.headers.get('Content-Length'))!==row.length){
      await res.body?.cancel()
      throw Error('No bounded weather response')
    }
    return new Uint8Array(await res.arrayBuffer())
  }
  return fieldData(t,await Promise.all(rows.map(get)))
}

