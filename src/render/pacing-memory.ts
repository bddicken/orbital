// The resolution a place could hold is learned by dropping frames there.
// Keep it between visits, so that only the first one has to learn it.
// Amounts are pixels, not scales: a window of another size starts from
// the same amount of work. One record for each combination of settings.
const key='orbital.pacing.1'
const kept=4

export type Places=Record<string,number>
type Stored=Record<string,{at:number;places:Places}>

// Reading the property itself throws where storage is blocked.
function local():Storage|undefined{
  try{return globalThis.localStorage}catch{return undefined}
}

function read(storage:Pick<Storage,'getItem'>):Stored{
  try{
    const stored=JSON.parse(storage.getItem(key)??'{}')
    return stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{}
  }catch{return {}}
}

/** Pixels each place held under these settings on an earlier visit. */
export function recallPlaces(settings:string,storage:Pick<Storage,'getItem'>|undefined=local()):Places{
  const places:Places={}
  if(!storage)return places
  let found:unknown
  try{found=read(storage)[settings]?.places}catch{return places}
  if(!found||typeof found!=='object')return places
  for(const [place,pixels] of Object.entries(found))
    if(place&&typeof pixels==='number'&&Number.isFinite(pixels)&&pixels>0)places[place]=pixels
  return places
}

/** Replace what is known for these settings. An empty record forgets it. */
export function storePlaces(settings:string,places:Places,now=Date.now(),
    storage:Pick<Storage,'getItem'|'setItem'>|undefined=local()){
  if(!storage)return
  try{
    const stored=read(storage)
    if(Object.keys(places).length)stored[settings]={at:now,places}
    else delete stored[settings]
    // Settings that were tried once should not accumulate for ever.
    const recent=Object.entries(stored).filter(([,entry])=>entry&&typeof entry.at==='number')
      .sort((a,b)=>b[1].at-a[1].at).slice(0,kept)
    storage.setItem(key,JSON.stringify(Object.fromEntries(recent)))
  }catch{/* Storage is optional. */}
}
