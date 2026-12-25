import {Vector3,Vector4} from 'three'
import type {ProbeSource,ProbeVolume} from './probe-volume'

export const catchlightCount=10
const count=catchlightCount
const weight=new Float32Array(72)
const positions=()=>Array.from({length:count},()=>new Vector4())
const axes=()=>Array.from({length:count},()=>new Vector3())

class Catchlight {
  readonly point:Vector3
  readonly u:Vector3
  readonly v:Vector3
  readonly rgb=new Vector3()
  score=0
  constructor(readonly source:ProbeSource){
    this.point=new Vector3(...source.at)
    this.u=new Vector3(...source.u)
    this.v=new Vector3(...source.v)
  }
}

const delta=new Vector3(),x=new Vector3(),y=new Vector3(),cross=new Vector3()

/** Reflect the solid angle of real visible diffusers, LCDs and open panes.
 * The projected axes are in radians at the eye, independent of the camera.
 * A small emitter's integrated energy survives a change in pixel footprint. */
export class EyeLights {
  readonly uniforms={
    uCatchCount:{value:0},uCatchAt:{value:positions()},uCatchX:{value:positions()},
    uCatchY:{value:positions()},uCatchColor:{value:axes()},
  }
  private cache=new Map<number,Catchlight>()
  private candidates:Catchlight[]=[]

  update(p:Vector3,fields:ProbeVolume[]){
    let total=0,energy=0
    for(const c of this.candidates){
      c.score=0
      c.rgb.setScalar(0)
    }
    for(const field of fields){
      weight.fill(0)
      field.incident(p,weight)
      if(weight[0]<=0)continue
      total+=weight[0];energy+=weight[1]
      for(let i=0;i<field.header.sources.length;i++){
        const source=field.header.sources[i],power=weight[i+2]
        if(power<=0)continue
        const q=source.at
        const key=Math.round(q[0]*1000)+1e5*Math.round(q[1]*1000)+1e10*Math.round(q[2]*1000)
        let c=this.cache.get(key)
        if(!c){
          c=new Catchlight(source)
          this.cache.set(key,c)
          this.candidates.push(c)
        }
        c.rgb.addScaledVector(field.colors[i],power)
        c.score=c.rgb.y+.12*(c.rgb.x+c.rgb.z)
      }
    }
    this.candidates.sort((a,b)=>b.score-a.score)
    const u=this.uniforms
    let written=0
    for(const light of this.candidates){
      if(written===count||light.score<.0005)break
      delta.subVectors(light.point,p)
      const distance=delta.length()
      if(distance<.13)continue
      delta.divideScalar(distance)
      x.copy(light.u).addScaledVector(delta,-light.u.dot(delta))
      if(x.lengthSq()<1.e-8){
        x.set(1,0,0)
        if(Math.abs(delta.x)>.96)x.set(0,1,0)
        x.addScaledVector(delta,-x.dot(delta)).setLength(.048)
      }
      const h=x.length()/distance
      x.normalize()
      y.crossVectors(delta,x).normalize()
      const v=light.v.lengthSq()===0?.048/distance:Math.abs(y.dot(light.v))/distance
      const projected=Math.max(.00004,h*v*4)
      const face=light.source.kind==='pane'?1:0
      if(!face&&light.u.lengthSq()>0&&cross.crossVectors(light.u,light.v).dot(delta)>=0)continue
      u.uCatchAt.value[written].set(delta.x,delta.y,delta.z,face)
      u.uCatchX.value[written].set(x.x,x.y,x.z,h)
      u.uCatchY.value[written].set(y.x,y.y,y.z,Math.max(v,.002))
      u.uCatchColor.value[written].copy(light.rgb).multiplyScalar(Math.PI/(Math.max(.01,total)*projected)).clampScalar(0,139)
      written++
    }
    u.uCatchCount.value=written
    return total>0?energy/total:undefined
  }
}

export const emitterUniforms=`
uniform int uCatchCount;
uniform vec4 uCatchAt[${count}],uCatchX[${count}],uCatchY[${count}];
uniform vec3 uCatchColor[${count}];
`

export const ocularGloss=emitterUniforms+`
vec3 glints(vec3 N,vec3 V,float film){
  vec3 ray=reflect(-V,N)*mat3(viewMatrix);
  vec3 shine=vec3(0.);
  vec3 dx=dFdx(ray),dy=dFdy(ray);
  for(int i=0;i<${count};i++){
    if(i>=uCatchCount)break;
    vec4 source=uCatchAt[i];
    float front=dot(ray,source.xyz);
    if(front<=.1)continue;
    vec2 size=vec2(uCatchX[i].w,uCatchY[i].w);
    vec2 p=abs(vec2(dot(ray,uCatchX[i].xyz),dot(ray,uCatchY[i].xyz)))/front;
    // Evaluate the area of each reflected aperture covered by the pixel.
    // Its two axes can have very different widths along a curved cornea.
    vec2 ax=vec2(dot(dx,uCatchX[i].xyz),dot(dy,uCatchX[i].xyz));
    vec2 ay=vec2(dot(dx,uCatchY[i].xyz),dot(dy,uCatchY[i].xyz));
    vec2 blur=sqrt(vec2(.00058)+.359*min(vec2(.6),vec2(dot(ax,ax),dot(ay,ay))));
    vec2 edge=size-p;
    vec2 box=smoothstep(-blur,blur,edge)-smoothstep(-blur,blur,edge-2.*size);
    vec2 spread=sqrt(size*size+blur*blur);
    float disc=(1.-smoothstep(.59,1.41,length(p/spread)))*size.x*size.y/(spread.x*spread.y);
    float cover=mix(box.x*box.y,disc,source.w);
    shine+=uCatchColor[i]*cover;
  }
  float reflectance=.022+.978*pow(1.-max(dot(V,N),0.),5.);
  return min(shine*reflectance*film,vec3(2.36));
}
`
