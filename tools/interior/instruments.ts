import {instrument} from './fittings/instrumentation'
import {utilities} from './fittings/utilities'
import {expressPack} from './fittings/express'
import type {Build,XYZ} from './mesh'

// Generic panel assemblies also occur on end cones, overhead and in
// storage modules. Every kind has a geometry builder, including Fast.
type Panel=Parameters<typeof instrument>[1]|Parameters<typeof utilities>[1]|'express'
export function plate(b:Build,id:Panel,at:XYZ,w:number,h:number){
  if(id==='interfaces'||id==='air'||id==='power'||id==='connectors')return utilities(b,id,at,w,h)
  if(id==='express')return b.fitting(id,at,w,h,()=>expressPack(b,w,h))
  instrument(b,id,at,w,h)
}
