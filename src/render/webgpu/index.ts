import {init} from 'naga-wasm'
import url from 'naga-wasm/naga_bg.wasm?url'
import {WebGPUContext} from './context'

export async function openWebGPU(canvas:HTMLCanvasElement){
  if(!navigator.gpu)throw Error('WebGPU is unavailable in this browser or context')
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
  if(!adapter)throw Error('No WebGPU adapter')
  const {limits,features,info}=adapter
  const requiredFeatures:GPUFeatureName[]=[]
  if(features.has('float32-filterable'))requiredFeatures.push('float32-filterable')
  if(features.has('timestamp-query'))requiredFeatures.push('timestamp-query')
  await init({module_or_path:url})
  const device=await adapter.requestDevice({label:'Orbital',requiredFeatures,requiredLimits:{
    maxTextureDimension2D:limits.maxTextureDimension2D,
    maxInterStageShaderVariables:limits.maxInterStageShaderVariables,
  }})
  try{
    const context=canvas.getContext('webgpu')
    if(!context)throw Error('WebGPU presentation unavailable')
    const name='WebGPU '+[...new Set([info?.vendor,info?.architecture,info?.description].filter(Boolean))].join(' ')
    return new WebGPUContext(canvas,device,context,name)
  }catch(error){
    device.destroy()
    throw error
  }
}
