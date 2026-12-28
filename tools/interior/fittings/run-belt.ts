import {Color} from 'three'
import type {Primitive} from '@gltf-transform/core'
import {slatPitch} from '../../../src/station/treadmill-drive'
import {Build,TAU,type XYZ} from '../mesh'
import {sheet} from './flexible'

const slats=22

// Two rows of rivets set into the green slats (ISS059-E-034662). Each
// strip is periodic in Y, including the bevel and the polished footpaths.
// Extra slats run under both closeouts so a one-pitch loop has no gap.
export function belt(b:Build){
  const half=slatPitch*.5-.0013
  const ring=(z:number,h:number,w:number):XYZ[]=>[[w,h,z],[-w,h,z],[-w,-h,z],[w,-h,z]]
  const green=new Color(0x789957),wear=new Color(0x9aa878)
  const profile=(u:number,v:number)=>{
    const x=(u-.5)*.467
    const worn=Math.exp(-(((Math.abs(x)-.097)/.052)**2))
    return green.clone().lerp(wear,.61*worn).multiplyScalar(.966+.03*Math.sin(141*x)+.046*Math.sin(Math.PI*v))
  }
  b.box([0,0,.217],[.477,1.53,.052],0x171c19,'rubber')
  for(let i=0;i<slats;i++){
    // Centre the swept volume, leaving half a pitch at each end.
    b.at([0,(i-slats/2)*slatPitch,.244],()=>{
      b.strip(ring(0,half,.235),ring(.0135,half,.235),0x435f39,'tread')
      b.strip(ring(.0135,half,.235),ring(.015,half-.0015,.2335),0x95af79,'tread')
      sheet(b,22,2,(u,v)=>[(u-.5)*.467,(v-.5)*2*(half-.0015),.015],profile,'tread')
      for(const s of [-1,1])for(const x of [.215,.226]){
        // Only the countersunk heads are exposed above the tread.
        const rim=(r:number,z:number)=>Array.from({length:6},(_,i):XYZ=>[
          s*x+r*Math.cos(i*TAU/6),.002+r*Math.sin(i*TAU/6),z,
        ])
        const bore=rim(.00131,.01544)
        b.strip(rim(.00326,.01558),bore,0xc2bca5,'tread')
        b.quad(bore[0],bore[1],bore[2],bore[3],0x50514d,'tread')
        b.quad(bore[3],bore[4],bore[5],bore[0],0x50514d,'tread')
      }
    })
  }
}

// The next slat already has a solved lighting sample one pitch ahead.
// Feed the two poses through the same interpolator as a sliding drawer.
// Keep this before quantization and mesh reordering.
export function beltLighting(p:Primitive){
  const light=p.getAttribute('_IRRADIANCE')!
  const points=p.getAttribute('POSITION')!.getArray()!
  const stride=points.length/slats
  if(!Number.isInteger(stride/3)||p.getAttribute('COLOR_1'))throw Error('Unexpected treadmill geometry')
  for(let i=stride;i<points.length;i++){
    const shift=i%3===1?slatPitch:0
    if(Math.abs(points[i]-points[i-stride]-shift)>.00001)throw Error('Mismatched treadmill slats')
  }
  const values=new Uint8Array(light.getArray()!)
  // The last strip stays hidden beneath the end cover at both poses.
  values.copyWithin(0,stride)
  p.setAttribute('COLOR_1',light.clone().setArray(values))
}
