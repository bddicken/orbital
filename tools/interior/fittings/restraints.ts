import {Build,type Paint,type XYZ} from '../mesh'
import {metal as m} from './mechanical'

// Straight elastic restraints sit clear of the backing in the middle.
// A little cupping across their width and a sewn return along each
// edge keep even very broad straps from looking like flat lines.
export function webbing(b:Build,p:XYZ,length:number,w:number,angle:number,
  tint:Paint=m.tape,bow=.004,phase=0){
  b.at(p,()=>{
    const n=Math.max(9,Math.ceil(length/.018)),h=w/2
    const at=(i:number,a:number,z=0):XYZ=>{
      const t=i/n,u=Math.sin(Math.PI*t)
      const fold=.033*w*Math.sin(t*24+phase)+.012*w*Math.sin(t*41-a)
      const wave=.024*w*Math.cos(t*23+a+phase)
      return [length*(t-.5),h*a+fold*u,z+u*(bow+wave+.041*w*Math.abs(a)**3)]
    }
    const top:XYZ[][]=[]
    for(let k=0;k<=n;k++)top.push([at(k,-1),at(k,-.8),at(k,0),at(k,.8),at(k,1),
      at(k,1,-.003),at(k,-1,-.003)].reverse())
    b.loft(top,tint,'soft')
    b.detail(()=>{
      for(const sign of [-1,1])b.cable(top.map((_,j)=>at(j,.881*sign,.0009)),
        Math.min(.00088,w*.019),tint,'soft',n,5)
    })
    for(const s of [-1,1])b.box([s*(length*.5-.003),0,-.001],[.006,w,.0042],tint,'soft')
  },[0,0,angle])
}

export function pad(b:Build,p:XYZ,w:number,h:number,tint:Paint=0xc1c1b7){
  b.at(p,()=>{
    b.box([0,0,.0016],[w,h,.0036],tint,'soft')
    b.detail(()=>{
      for(const s of [-1,1]){
        b.box([s*(w/2-.002),0,.00352],[.00088,h-.002,.00063],m.shell,'soft')
        b.box([0,s*(h/2-.002),.0035],[w-.002,.00086,.00063],m.shell,'soft')
      }
    })
  })
}
