import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m,screw} from './mechanical'
import {legend} from './markings'

type Key=string|[string,number]
const rows:Key[][]=[
  ['Esc','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12','Ins','Del'],
  ['~','1','2','3','4','5','6','7','8','9','0','-','=', ['Back',2]],
  [['Tab',1.52],'Q','W','E','R','T','Y','U','I','O','P','[',']',['\\',1.48]],
  [['Caps',1.79],'A','S','D','F','G','H','J','K','L',';',"'",
    ['Enter',2.21]],
  [['Shift',2.26],'Z','X','C','V','B','N','M',',','.','/',['Shift',1.74],'↑'],
  ['Fn','Ctrl','Alt',['',5.99],'Alt','Ctrl','Home','←','↓','→'],
]
const shifted='!@#$%^&*()'
const keyway=0x15191d
const casing=0x212329
function keyInk(name:string,aspect:number,blue:boolean){
  const wide=Math.min(5,Math.max(1,Math.round(aspect*2)/2))
  const w=Math.round(wide*36)
  return tile('Button '+name+' '+wide+' '+blue,w,36,g=>{
    g.fillStyle=blue?'#25384a':'#292d31'
    g.fillRect(0,0,w,36)
    g.textAlign='left'
    g.fillStyle='#e4e3df'
    g.font=(name.length>1?'600 12px':'600 17px')+' Helvetica, Arial, sans-serif'
    if(!name)return
    if(name.length===1&&'1234567890'.includes(name)){
      g.fillText(name,5,28,16)
      g.font='bold 11px Helvetica';g.fillStyle='#c7c7be'
      g.fillText(shifted['1234567890'.indexOf(name)],w-16,14,13)
    }else if(name.startsWith('F')&&name.length>1){
      g.fillText(name,4,16,w-6)
      g.fillStyle='#97c3d5'
      g.fillRect(6,25,9,3)
    }else g.fillText(name,5,21,w-9)
  })
}

// One tapered double-shot keycap per switch, including the space bar.
// Ink is applied to the moulded face. The gaps are open between caps.
export function keycap(b:Build,p:XYZ,w:number,h:number,name:string,blue=false){
  const [x,y,z]=p
  const ring=(inset:number,elevation:number):XYZ[]=>{
    const dx=w/2-inset,dy=h/2-inset
    return [[x-dx,y-dy,z+elevation],[x+dx,y-dy,z+elevation],
      [x+dx,y+dy,z+elevation],[x-dx,y+dy,z+elevation]]
  }
  const low=ring(0,0),edge=ring(.00046,.00232),face=ring(.00109,.00307)
  b.strip(low,edge,keyway,'rubber')
  b.strip(edge,face,blue?0x374958:0x42454b,'rubber')
  b.quad(face[0],face[1],face[2],face[3],0xffffff,'print',keyInk(name,w/h,blue))
  if(name==='F'||name==='J')b.detail(()=>{
    b.box([x,y-h*.294,z+.00328],[w*.31,.00081,.00047],0x474b53,'rubber')
  })
}

export function keyboard(b:Build,at:XYZ,w:number,h:number,compact=false,capture=false){
  b.fitting(compact?'Robotics keyboard':'Laptop keyboard',at,w,h,()=>{
    const pitch=w/15.37
    const rowH=Math.min(h/(compact?6.31:9.43),pitch*.947)
    const top=h*.5-.002
    const field=rowH*5.922
    b.box([0,top-field*.5,-.00012],[w,field+.002,.00159],0x080b0d,'rubber')
    let stickX=0,stickY=0
    for(const [j,row] of rows.entries()){
      const y=top-rowH*(j===0?.367:j+.372)
      const stepH=j===0?.715*rowH:.972*rowH
      let left=-7.5*pitch
      for(const entry of row){
        const [name,width]=typeof entry==='string'?[entry,1]:entry
        const x=left+.5*width*pitch
        const gap=j===0&&['Esc','F4','F8','F12'].includes(name)?.0037:.00127
        if(capture&&/^[A-Z]$/.test(name))b.mark(name,[x,y,.00353])
        keycap(b,[x,y,.00046],pitch*width-gap,stepH-.0009,name,name==='Enter')
        if(name==='G'){stickX=x+pitch*.5;stickY=y-.5*rowH}
        left+=pitch*width
      }
    }
    b.disc([stickX,stickY,.00365],pitch*.243,.0028,0xab3024,'rubber',12)
    b.disc([stickX,stickY,.00524],pitch*.213,.0009,0xc64236,'rubber',12)
    b.detail(()=>{
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)
        b.disc([stickX+i*pitch*.091,stickY+j*pitch*.091,.00589],.00047,.00058,0x812b27,'rubber',5)
      for(const s of [-1,1])screw(b,w*.489*s,top-field*.5,.001,.0015,true)
    })
    if(compact)return
    const width=w*.326,height=h-field-.008
    const y=-.5*h+.5*height+.002
    b.box([-.025*w,y,.00059],[width,height,.0018],0x101318,'rubber')
    b.box([-.025*w,y-.13*height,.00141],[width-.003,height*.69,.0021],0x2a2c30,'rubber')
    for(const s of [-1,0,1]){
      const x=width*s*.336-.025*w
      b.box([x,y+height*.364,.00181],[width*.316,height*.239,.0035],s===0?0x21242b:0x303139,'rubber')
      b.box([x,y+height*.468,.00376],[width*.29,.0011,.0006],s===0?0x565a61:0x98302a,'rubber')
    }
    b.detail(()=>{
      for(let j=0;j<3;j++)b.box([-.025*w,y+height*(.305+.041*j),.0038],[.017,.00087,.00071],0x545455,'rubber')
      legend(b,[-w*.394,y+.012,.00071],.04,.009,'PORT  2','black')
      for(const s of [-1,1]){
        const x=s*(w*.5+.006)
        for(let i=-4;i<=4;i++)b.box([x,.007+i*.009,-.00003],[.0033,.0038,.002],0x090d10,'rubber')
      }
      b.box([w*.27,y+.018,.00046],[.054,.016,.0014],casing,'rubber')
      b.disc([w*.348,y+.017,.00125],.002,.0017,0x92d285,'lamp',8)
      b.disc([w*.316,y+.017,.00125],.002,.0017,m.iron,'metal',8)
    })
  })
}
