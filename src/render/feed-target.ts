import {SRGBColorSpace,WebGLRenderTarget,type ColorSpace} from 'three'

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
