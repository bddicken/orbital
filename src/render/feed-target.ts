import {CubeCamera,SRGBColorSpace,WebGLCubeRenderTarget,WebGLRenderTarget,type Camera,type ColorSpace} from 'three'
import {MirrorLens} from './mirror-lens'

// Three selects display shaders for the canvas and XR display targets.
// Use the same program and sample count for the cabin cameras so a first
// look at a monitor doesn't compile the whole station again. Keep actual
// RGBA8 storage linear for the LCD's own exposure and colour response.
// LocalShadow.receive bypasses the display transfer for these draws.
export class FeedTarget extends WebGLRenderTarget {
  readonly isXRRenderTarget=true
  constructor(width:number,height:number,samples:number,colorSpace:ColorSpace=SRGBColorSpace){
    super(width,height,{samples,colorSpace,internalFormat:'RGBA8'})
  }
}

// A monitor or a single face of the visor may be rendered between two
// views from the same eye. Neither should change the detail remembered
// by that eye. The visor can also resolve via an ordinary HDR target.
export function auxiliaryView(camera:Camera,target:WebGLRenderTarget|null){
  return target instanceof FeedTarget||target instanceof WebGLCubeRenderTarget||
    camera.parent instanceof CubeCamera||camera instanceof MirrorLens
}
