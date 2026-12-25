import {readFile,writeFile} from 'node:fs/promises'
import {parseAurora,service} from '../src/weather/aurora'
const raw=process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):await (await fetch(service)).json()
const {observation,forecast,values}=parseAurora(raw,process.argv[2]?Date.parse(raw['Observation Time']):Date.now())
const file=Buffer.alloc(values.length+8)
file.writeUInt32LE(observation/1000,0)
file.writeUInt32LE(forecast/1000,4)
file.set(values,8)
await writeFile('public/data/aurora.bin',file)
console.log('NOAA SWPC observation',new Date(observation),'valid at',new Date(forecast))
