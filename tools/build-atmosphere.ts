// Integrate once per solar zenith and height. All positions are in km.
// The atmosphere is horizontally uniform. Local weather is rendered
// separately and never baked into this table.
import {writeFileSync} from 'node:fs'
import {DataUtils} from 'three'
import {R,top,rayleigh,ozone,aerosolProfile,aerosolAlbedo,sulfate,sulfateDepth,pathScale,directWidth as W,directHeight as H,
  diffuseWidth as dw,diffuseHeight as dh,size,direction,horizontal} from '../src/render/air'
import {clearDepth} from '../src/weather/source'

const table=new Float64Array(size)
const reference=new Float64Array(W*H*4)
const column=clearDepth-sulfateDepth
const albedo=[.109,.126,.142]
const sq=(x:number)=>x*x
const radius=R+top
const ozoneDensity=(h:number)=>Math.max(0,1-Math.abs(h-25)/15)
const samples=128
const disc=[[-.9,.0545],[-.632,.143],[-.328,.193],[0,.219],[.328,.193],[.632,.143],[.9,.0545]]
function direct(h:number,mu:number,index:number,weight:number){
  const r=R+h,b=r*mu
  if(b<0&&sq(r)-sq(b)<sq(R))return
  const length=Math.sqrt(Math.max(0,sq(b)+(radius-r)*(radius+r)))-b
  let ray=0,aer=0,high=0,o=0
  for(let i=0;i<samples;i++){
    const f=(i+.5)/samples
    const s=length*f*f,ds=2*f*length/samples
    const z=Math.max(0,Math.sqrt(s*(s+2*b)+sq(r))-R)
    ray+=ds*Math.exp(-z/8)
    aer+=ds*aerosolProfile(z)
    high+=ds*sulfate(z)
    o+=ds*ozoneDensity(z)
  }
  const trans=Math.exp(-aer*column)
  for(let c=0;c<3;c++){
    const light=weight*Math.exp(-(rayleigh[c]*ray+high+ozone[c]*o))
    table[index+c]+=light
    reference[index+c]+=light*trans
  }
}
for(let i=0;i<H;i++)for(let j=0;j<W;j++){
  const h=top*sq(i/(H-1)),mu=direction(h,j/(W-1))
  const index=(W*i+j)*4
  const dip=Math.sqrt(h*(2*R+h))/(R+h)
  if(Math.abs(mu+dip)>.085)direct(h,mu,index,1)
  else for(const [d,w] of disc)direct(h,mu+d*.00465*Math.sqrt(1-mu*mu),index,w)
  // Alpha holds the effective slant column. Weight the partially visible
  // Sun by transmitted red light, which survives deepest into twilight.
  // Derive it from the two disc integrals before rounding to half floats.
  if(table[index]>0)table[index+3]=Math.log(table[index]/reference[index])/(column*pathScale)
}

const sun=[0,0,0]
function sunlight(h:number,mu:number){
  h=Math.min(top,Math.max(0,h))
  const x=Math.min(W-1.001,Math.max(0,horizontal(h,mu)*(W-1)))
  const y=Math.min(H-1.001,Math.sqrt(h/top)*(H-1))
  const dx=x%1,dy=y%1,index=4*(Math.floor(x)+W*Math.floor(y))
  for(let c=0;c<3;c++){
    const i=index+c
    const a=reference[i]*(1-dx)+reference[i+4]*dx
    const b=reference[i+4*W]*(1-dx)+reference[i+4*W+4]*dx
    sun[c]=a*(1-dy)+b*dy
  }
}

// Integrate single scattering over a sphere of directions. Estimate
// higher orders from the fraction of isotropic light that returns to the
// sample, iterating the resulting geometric series analytically. The second
// hemisphere integral estimates irradiance on an upward-facing surface.
function ambient(h:number,mu:number,index:number){
  const r=R+h
  const L=[0,0,0],bounce=[0,0,0],T=[1,1,1]
  const mean=[0,0,0],E=[0,0,0],returning=[0,0,0],indirect=[0,0,0]
  const nz=14,na=7,n=nz*na
  for(let d=0;d<nz;d++){
    const z=(d+.5)*2/nz-1
    const b=r*z
    const hit=b<0&&sq(b)>h*(2*R+h)
    const length=hit?-b-Math.sqrt(sq(b)-h*(2*R+h)):
      Math.sqrt(Math.max(0,sq(b)+(radius-r)*(radius+r)))-b
    for(let j=0;j<na;j++){
      const a=(j+.5)*Math.PI/na
      const cosine=z*mu+Math.sqrt((1-z*z)*(1-mu*mu))*Math.cos(a)
      const phaseR=.1875*(1+cosine*cosine)
      const g=.78
      const phaseM=.25*(1-g*g)/Math.pow(1+g*g-2*g*cosine,1.5)
      L.fill(0)
      bounce.fill(0)
      T.fill(1)
      const intervals=36
      // Split at the tangent for rays that miss the ground. For the rest,
      // cluster samples near their low endpoint to resolve the aerosol layer.
      const tangent=hit?length:Math.max(0,-b)
      let prev=0
      for(let step=1;step<=intervals;step++){
        const t=step/intervals
        const end=hit?length*(1-sq(1-t)):tangent===0?length*t*t:
          t<.5?tangent*(1-sq(1-2*t)):tangent+(length-tangent)*sq(t*2-1)
        const ds=end-prev,s=.5*(prev+end)
        prev=end
        const localR=Math.sqrt(s*(s+2*b)+sq(r))
        const alt=Math.max(0,localR-R)
        const dens=Math.exp(-alt*.125)
        const m=column*aerosolProfile(alt)+sulfate(alt),o=ozoneDensity(alt)
        const incidence=(r*mu+cosine*s)/localR
        sunlight(alt,incidence)
        for(let c=0;c<3;c++){
          const ray=rayleigh[c]*dens
          const extinction=ray+m+o*ozone[c]
          const trans=Math.exp(-ds*extinction)
          const factor=(1-trans)/extinction*T[c]
          L[c]+=factor*sun[c]*(ray*phaseR+m*aerosolAlbedo*phaseM)
          bounce[c]+=factor*(ray+m*aerosolAlbedo)
          T[c]*=trans
        }
      }
      if(hit){
        const incidence=(r*mu+cosine*length)/R
        sunlight(0,incidence)
        for(let c=0;c<3;c++){
          L[c]+=T[c]*albedo[c]*Math.max(0,incidence)*sun[c]
          bounce[c]+=T[c]*albedo[c]
        }
      }
      for(let c=0;c<3;c++){
        mean[c]+=L[c]/n
        returning[c]+=bounce[c]/n
        E[c]+=4*Math.max(0,z)*L[c]/n
        indirect[c]+=4*Math.max(0,z)*bounce[c]/n
      }
    }
  }
  for(let c=0;c<3;c++){
    const multiple=mean[c]/(1-returning[c])
    table[index+c]=multiple
    table[index+4*dw+c]=E[c]+multiple*indirect[c]
  }
}

for(let i=0;i<dh;i++){
  if(i%16===0)console.log('Computing scattered sunlight',i,'/',dh)
  const h=top*sq(i/(dh-1))
  for(let j=0;j<dw;j++){
    const mu=direction(h,j/(dw-1))
    const index=4*(W*(H+i)+j)
    table[index+3]=aerosolProfile(h)
    if(mu>-.44)ambient(h,mu,index)
  }
}
if(!table.every(x=>Number.isFinite(x)&&x>=0&&x<1.5))throw Error('Nonphysical optical depth')
writeFileSync('public/data/atmosphere.bin',Uint16Array.from(table,t=>DataUtils.toHalfFloat(t)))

