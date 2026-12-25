import type {Location} from '../earth'
import type {Target} from '../flight/observation'
import landmarks from '../flight/landmarks.json'

export {landmarks}
export type City=[name:string,region:string,lat:number,lon:number,aliases:string]
type Entry={place:Target;name:string;words:string}
const aliases:Record<string,string>={
  'New York':'NYC|New York City', 'Mumbai':'Bombay', 'Kyiv':'Kiev', 'Kiev':'Kyiv',
  'Los Angeles':'LA','Honolulu':'Oahu','San Francisco':'SF','Washington, D.C.':'Washington DC',
  'Mexico City':'Ciudad de Mexico', 'Munich':'München', 'Rome':'Roma', 'Vienna':'Wien',
  'Florence':'Firenze','Nile Delta':'River Nile', 'Mount Everest':'Sagarmatha|Chomolungma',
  'Eye of the Sahara':'Richat Structure', 'Southern Patagonian Ice Field':'Patagonia',
  'Guanabara Bay':'Rio', 'Great Bahama Bank':'Bahamas', 'Great Barrier Reef':'Coral Sea',
  'Hawaiʻi Island':'Hawaii|Big Island|Mauna Loa', 'Kennedy Space Center':'Cape Canaveral',
}
const plain=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/\p{M}|[ʻ’'\u02bc.]/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\bmt\b/g,'mount').trim()
function entry(place:Target,extra=''):Entry {
  const name=plain(place.name)
  const words=plain([place.name,aliases[place.name],place.region,extra].filter(Boolean).join(' '))
  return {name,words,place}
}
export function parseCoordinates(value:string):Location|undefined {
  const m=value.trim().replaceAll('−','-').match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*°?\s*([NS]?)(?:\s*[,;]\s*|\s+)([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*°?\s*([EW]?)$/i)
  if(!m||m[2]&&/^[+-]/.test(m[1])||m[4]&&/^[+-]/.test(m[3]))return
  const lat=Number(m[1])*(/s/i.test(m[2])?-1:1)
  const lon=Number(m[3])*(/w/i.test(m[4])?-1:1)
  if(Math.abs(lat)<=90&&Math.abs(lon)<=180)return {lat,lon}
}
const curated=landmarks.map(t=>entry(t))
export class Gazetteer {
  private cities:Entry[]=[]
  private pending?:Promise<void>
  failed=false
  load(){
    if(this.cities.length)return Promise.resolve()
    return this.pending??=fetch('./data/cities.json')
      .then(async r=>{
        if(!r.ok)throw Error('Gazetteer unavailable')
        this.parse(await r.json())
      }).catch(()=>{this.failed=true})
      .finally(()=>{this.pending=undefined})
  }
  parse(table:City[]){
    this.cities=table.map(([name,region,lat,lon,other])=>entry({name,region,lat:lat/10000,lon:lon/10000},other))
    this.failed=false
  }
  search(input:string,limit=10){
    const q=plain(input)
    if(!q)return []
    const tokens=q.split(' ')
    const hits:{score:number;place:Target}[]=[]
    for(const list of [curated,this.cities]){
      for(const {place,name,words} of list){
        if(!tokens.every(t=>words.includes(t)))continue
        const score=name===q?0:name.startsWith(q)?1:(' '+name).includes(' '+q)?2:
          name.includes(q)?3:tokens.some(t=>name.startsWith(t))?4:(' '+words).includes(' '+q)?5:6
        hits.push({score,place})
      }
    }
    const found:Target[]=[]
    for(const {place} of hits.sort((a,b)=>a.score-b.score)){
      if(found.some(t=>t.name===place.name&&Math.abs(t.lat-place.lat)<.12&&Math.abs(t.lon-place.lon)<.12))continue
      found.push(place)
      if(found.length>=limit)break
    }
    return found
  }
}
