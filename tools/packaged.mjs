import {existsSync} from 'node:fs'
import {extname,join} from 'node:path'

// Keep the simulator handle private to this in-memory build. Playwright
// fulfills requests locally so the benchmark never writes to dist or
// competes with a running dev server for its port.
export async function packaged(){
  const {build}=await import('vite')
  const result=await build({
    logLevel:'error',build:{write:false,copyPublicDir:false},
    plugins:[{name:'benchmark-entry',enforce:'pre',transform(code,id){
      if(id.endsWith('/src/main.ts'))return code.replace('import.meta.env.DEV','true')
    }}],
  })
  const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.wasm':'application/wasm'}
  const files=new Map()
  for(const {output} of [result].flat())for(const file of output){
    const body=file.type==='chunk'?file.code:file.source
    files.set(file.fileName,{body:typeof body==='string'?body:Buffer.from(body),contentType:types[extname(file.fileName)]})
  }
  return (route,url=new URL(route.request().url()))=>{
    const name=decodeURIComponent(url.pathname.slice(1))||'index.html'
    if(name.startsWith('api/'))return route.fulfill({status:204})
    if(name.includes('..')||name.includes('\\'))return route.abort()
    if(files.has(name))return route.fulfill(files.get(name))
    const path=join('public',name)
    return existsSync(path)?route.fulfill({path}):route.fulfill({status:404})
  }
}


export function backendURL(base){
  const url=new URL(base),choice=process.env.RENDERER
  if(choice){
    if(!['webgl','webgpu'].includes(choice))throw Error('RENDERER must be webgpu or webgl')
    url.searchParams.set('renderer',choice)
  }
  return url.href
}
export const gpuFlags=process.env.RENDERER==='webgpu'?['--disable-webgl']:[]
