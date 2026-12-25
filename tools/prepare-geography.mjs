// Natural Earth 1:50m. Quantize angular coordinates to 1/100 degree.
// All lookup and rendering happens locally without a reverse geocoding service.
import fs from 'node:fs'
const rings=[], labels=[], coords=[]
for(const src of ['countries','oceans']){
  const {features}=JSON.parse(fs.readFileSync('.work/raw/'+src+'.json','utf8'))
  if(src==='oceans')features.reverse() // Prefer named seas over broader water bodies.
  for(const {properties:p,geometry:g} of features){
    if(!g)continue
    const name=src==='countries'?p.NAME_EN: p.name.match(/Atlantic Ocean|Pacific Ocean/)?p.name:p.name_en||p.name
    const label=labels.push(name)-1
    for(const poly of g.type==='MultiPolygon'?g.coordinates:[g.coordinates]){
      if(poly[0].length<3)continue
      const start=coords.length
      const offsets=[]
      const bounds=[18000,9000,-18000,-9000]
      for(const ring of poly) {
        let lastX,lastY
        for(const [lon,lat] of ring){
          const x=Math.round(lon*100),y=Math.round(lat*100)
          if(x===lastX&&y===lastY)continue
          bounds[0]=Math.min(bounds[0],x)
          bounds[1]=Math.min(bounds[1],y)
          bounds[2]=Math.max(bounds[2],x)
          bounds[3]=Math.max(bounds[3],y)
          lastX=x
          lastY=y
          coords.push(x,y)
        }
        offsets.push(coords.length)
      }
      rings.push([label,+(src==='countries'),...bounds,start,...offsets])
    }
  }
}
const json=Buffer.from(JSON.stringify([labels,rings]))
const data=Buffer.alloc(4)
data.writeUInt32LE(json.length)
fs.writeFileSync('public/data/geography.bin',Buffer.concat([data,json,Buffer.alloc(json.length%2),Buffer.from(new Int16Array(coords).buffer)]))
console.log(labels.length+' places, '+rings.length+' polygons, '+coords.length/2+' points')

// Natural Earth 1:10m populated places. Keep a compact, local gazetteer,
// sorted to resolve ambiguous names in favor of the largest settlement.
const cities=JSON.parse(fs.readFileSync('.work/raw/cities.json','utf8')).features
  .filter(f=>f.geometry && f.properties.name)
  .sort((a,b)=>b.properties.pop_max-a.properties.pop_max)
  .map(({geometry:g,properties:p})=>{
    const country=p.adm0name==='United States of America'?'United States':p.adm0name
    const region=[...new Set([p.adm1name!==p.name?p.adm1name:null,country].filter(Boolean))].join(', ')
    const aliases=[...new Set([p.nameascii,...p.namealt?.split('|')??[],p.iso_a2]
      .filter(a=>a&&a!==p.name&&a!=='-99'))].join('|')
    return [p.name,region,Math.round(g.coordinates[1]*10000),Math.round(g.coordinates[0]*10000),aliases]
  })
fs.writeFileSync('public/data/cities.json',JSON.stringify(cities))
console.log(cities.length+' cities')
