import fs from 'node:fs'
import sharp from 'sharp'

const source='public/earth/',target=source+'small/'
fs.mkdirSync(target,{recursive:true})
for (const [file,size] of [['day.webp',4096],['night.jpg',4096],['sky.webp',2048]]) {
  const im=sharp(source+file).resize(size)
  if(file.endsWith('.jpg'))im.greyscale().jpeg({quality:92})
  else if(file.endsWith('.webp'))im.webp({quality:90})
  await im.toFile(target+file)
}
