import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {sheet} from './flexible'
import {printed} from './node-panel'
import {script,write,type Hand} from './thread'

const pair=[-1,1]
export type Relief=(x:number,y:number)=>number
export interface Sheet {turn?:number;curl?:number;hold?:'tape'|'clip'|'pins'|'none';tint?:Paint}

// Loose sheets on a board. The free lower edge curls off the wall and the
// writing follows the paper, so nothing here is a picture of a page.
export function page(b:Build,p:XYZ,w:number,h:number,{turn=0,curl=0,hold='tape',tint=0xf1eee3}:Sheet,draw:(z:Relief)=>void){
  b.at(p,()=>{
    // Stay clear of the wall, or the light under the sheet shows through.
    const z:Relief=(x,y)=>.0027+curl*(Math.max(0,.5-y/h-.42)*2)**1.6*.05*(1+.6*x/w)
    // Place points at the two side edges only. One under a letter would be
    // in its shadow and spread a grey smudge over the page.
    sheet(b,1,curl?14:1,(u,v)=>[(u-.5)*w,(v-.5)*h,z((u-.5)*w,(v-.5)*h)],tint,'soft')
    b.detail(()=>draw(z))
    const y=h/2
    if(hold==='tape')b.box([0,y-.004,.0046],[.032,.013,.0016],0xd9ae52,'soft')
    if(hold==='pins')for(const s of pair)b.disc([s*(w/2-.009),y-.009,.0055],.005,.005,s>0?m.red:m.blue,'polymer',14)
    if(hold==='clip'){
      // Bulldog clip on a short tether.
      b.box([0,y-.002,.006],[.05,.022,.012],m.gun,'metal',.003)
      for(const s of pair)b.cable([[s*.014,y+.004,.011],[s*.013,y+.019,.016],[s*.006,y+.025,.014],[0,y+.026,.013]],.0013,m.silver,'metal',9,6)
    }
  },[0,0,turn])
}

/** Typed document: heading, rule and rows of text sized to fit the page. */
export function document(b:Build,p:XYZ,w:number,h:number,title:string,rows:string[],{ink=printed,accent=0x1f4f7d,...how}:Sheet&{ink?:Paint;accent?:Paint}={}){
  page(b,p,w,h,how,z=>{
    const put=(x:number,y:number,size:number,text:string,c:Paint,more:Hand={})=>
      write(b,[x,y,.0009],Math.min(size,(w-.02)/script(text).width),text,c,{over:z,lift:.0001,...more})
    const head=Math.min(.013,h*.07),pitch=(h-.03-head*2.1)/rows.length
    put(0,h/2-.016-head*.5,head,title,accent,{weight:.19})
    b.box([0,h/2-.02-head*1.25,z(0,h/2-.03)+.0004],[w-.016,.0009,.0004],accent)
    rows.forEach((text,i)=>{
      const y=h/2-.022-head*2.1-i*pitch
      if(text.startsWith('*'))put(-w/2+.01,y,pitch*.6,text.slice(1),0xb03a2a,{align:'left',weight:.18})
      else if(text)put(-w/2+.01,y,pitch*.54,text,ink,{align:'left',weight:.13})
    })
  })
}

/** Clipboard or notice board with a raised rim. Draw its papers on top. */
export function noticeBoard(b:Build,p:XYZ,w:number,h:number,tint:Paint,draw:()=>void){
  b.at(p,()=>{
    cover(b,[0,0,0],w,h,.012,0x9aa1a3,'metal',.01)
    cover(b,[0,0,.0025],w-.014,h-.014,.004,tint,'soft',.007)
    b.at([0,0,.0026],draw)
  })
}
