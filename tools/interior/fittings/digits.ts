import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'

const bars:Record<string,number>={
  '0':0x3f,'1':0x06,'2':0x5b,'3':0x4f,'4':0x66,'5':0x6d,'6':0x7d,'7':0x07,
  '8':0x7f,'9':0x6f,'-':0x40,' ':0x00,'C':0x39,'H':0x76,'F':0x71,'L':0x38,'P':0x73,
}

// Individual luminous bars sit below a smoked lens. A decimal is
// mounted between modules and does not take up another digit position.
export function digits(b:Build,p:XYZ,w:number,h:number,text:string,light:Paint=0xabc128){
  b.at(p,()=>{
    const n=text.replaceAll('.','').length
    const unit=Math.min(w/(n+.94),h*.629)
    let pos=(1-n)*.5
    cover(b,[0,0,.006],w,h,.007,m.gun,'rubber',.002)
    b.box([0,0,.0062],[w*.932,h*.795,.001],0x0e1817,'rubber')
    for(const c of text){
      if(c==='.'){
        b.disc([(pos-.5)*unit,-.445*unit,.007],unit*.075,.0008,light,'lamp',6)
        continue
      }
      const bits=bars[c]
      if(bits===undefined)throw Error('Unknown LED character '+c)
      if(bits)b.signal([pos*unit,0,.00768],unit*.252,light)
      for(let k=0;k<7;k++){
        const vertical=![0,3,6].includes(k)
        const x=[0,.276,.276,0,-.276,-.276,0][k]
        const y=[.52,.26,-.26,-.52,-.26,.26,0][k]
        const on=(bits&(1<<k))!==0
        const draw=()=>b.box([(pos+x+.092*y)*unit,y*unit,.00704],
          [(vertical?.104:.465)*unit,(vertical?.428:.094)*unit,.00059],
          on?light:0x24332b,on?'lamp':'paint')
        if(on)draw()
        else b.detail(draw)
      }
      pos++
    }
    b.detail(()=>b.quad([-w*.465,-h*.394,.0076],[w*.465,-h*.394,.0076],
      [w*.465,h*.394,.0076],[-w*.465,h*.394,.0076],0x7b9596,'instrumentGlass'))
  })
}
