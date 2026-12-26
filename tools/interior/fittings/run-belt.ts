import {Color,SRGBColorSpace} from 'three'
import {Build,Random,type XYZ} from '../mesh'
import {sheet} from './flexible'
import {stud} from './node-panel'

const pair=[-1,1]
/** The running belt: broad green slats, riveted at both ends (ISS059-E-034662). */
export function belt(b:Build){
  const r=new Random(3119),n=16,pitch=.0888,half=.0424
  for(let i=0;i<n;i++){
    const y=(i-(n-1)/2)*pitch,warm=r.range(0,1),tone=r.range(-.045,.045),phase=r.range(0,9)
    const smudge=[r.range(-.28,.28),r.range(-.6,.6),r.chance(.45)?r.range(.12,.3):0]
    const ring=(z:number,h:number,w:number):XYZ[]=>[[w,h,z],[-w,h,z],[-w,-h,z],[w,-h,z]]
    b.at([0,y,.2445],()=>{
      b.strip(ring(0,half,.346),ring(.0145,half,.346),0x54724a,'metal')
      b.strip(ring(.0145,half,.346),ring(.0165,half-.002,.344),0x9dbd8c,'metal')
      // Each slat took the dye a little differently. Shoes have dulled two
      // paths down the middle and left a few rubber marks.
      const tint=(u:number,v:number)=>{
        const x=(u-.5)*.688,t=2*v-1
        const path=Math.exp(-(((Math.abs(x)-.1)/.075)**2))*(.5+.25*Math.sin(i*1.7+phase)+.12*Math.sin(x*61+i*3))
        const mark=smudge[2]*Math.exp(-(((x-smudge[0])/.03)**2)-((t-smudge[1])/.4)**2)
        const c=(a:number,d:number,worn:number)=>Math.min(1,Math.max(0,((a+(d-a)*warm)*(1-.2*path)+worn*.2*path)*(1+tone)*(1-mark)))
        return new Color().setRGB(c(.49,.54,.66),c(.63,.64,.68),c(.47,.43,.58),SRGBColorSpace)
      }
      sheet(b,26,3,(u,v)=>[(u-.5)*.688,(v-.5)*2*(half-.002),.0165],tint,'anodized')
    })
    b.detail(()=>{for(const s of pair)for(const t of [-1,0,1])stud(b,s*(t?.332:.322),y+t*.027,.261,.0044,i+t)})
  }
}
