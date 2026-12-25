import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend,stock,warning} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {line,plumbing} from './lines'
import {port} from './ports'

const pair=[-1,1]
export const stainless=0xb6b6b0,chromate=0x9a8650,light=0xb7b9b4,insulation=0xe0ded3

export function track(b:Build,p:XYZ,span:number,vertical=false,tint:Paint=m.aluminum,w=.029){
  b.at(p,()=>{
    b.box([0,0,-.018],[span,w,.036],tint,'metal')
    b.box([0,w*.42,-.04],[span,.004,.07],tint,'metal')
    b.box([0,-w*.45,-.043],[span,.003,.072],m.nickel,'metal')
    const n=Math.max(2,Math.floor(span/.056))
    for(let i=0;i<n;i++){
      const x=span*((i+.5)/n-.5)
      if(i%3===1)b.disc([x,0,.0006],.0054,.0016,m.iron,'rubber',9)
      else b.detail(()=>{
        for(const t of pair)screw(b,x+t*.007,0,.0001,.00325)
      })
    }
  },[0,0,vertical?.5*Math.PI:0])
}

// A tool-accessible tray at the front of a much deeper replaceable unit.
export function tray(b:Build,p:XYZ,w:number,h:number,tint:Paint=light){
  b.at(p,()=>{
    cover(b,[0,0,-.022],w-.014,h-.01,.161,m.iron,'metal',.006)
    cover(b,[0,0,-.006],w,h,.024,tint,'metal',.005)
    for(const s of pair){
      b.box([s*(.5*w-.021),0,-.001],[.037,h-.004,.017],m.nickel,'metal')
      const span=h>.094?.286:.227
      for(const k of pair){
        b.disc([s*(w*.5-.021),h*span*k,.01],.011,.011,m.tungsten,'metal',6)
        screw(b,s*(w*.5-.021),h*span*k,.016,.007)
      }
    }
  })
}

export function guard(b:Build,p:XYZ,r:number){
  const [x,y,z]=p
  for(const s of pair){
    b.box([x+s*r*.702,y,z-.044],[.031,r*1.713,.034],m.nickel,'metal')
    b.box([x+s*r*.702,y-.68*r,z-.005],[.043,.083,.067],m.aluminum,'metal')
    b.box([x+s*r*.702,y-.69*r,z+.029],[.025,.041,.004],m.iron,'rubber')
  }
}

function tankFrame(b:Build,x:number,y:number,z:number,r:number,up:number){
  const level=y+r*1.075*up
  b.box([x,level,z-.223],[r*2.193,.024,.366],m.nickel,'metal')
  for(const s of pair){
    b.box([x+s*(r-.002),y+.276*r*up,z-.276],[.023,1.58*r,.073],m.aluminum,'metal')
    b.box([x+s*.642*r,y+.9*r*up,z-.025],[.036,.311*r,.05],m.nickel,'metal')
    b.box([x+s*.733*r,y+.76*r*up,z-.021],[.017,r*.481,.024],m.aluminum,'metal')
    b.detail(()=>screw(b,x+s*.64*r,y+.924*r*up,z+.001,.0055))
  }
}

// The product and wastewater tanks have reflective dished ends with a
// fine stepped lip, dark ribbed jackets, and a pair of rigid feed lines.
export function storageTank(b:Build,p:XYZ,r:number,up:number){
  b.at(p,()=>{
    tankFrame(b,0,0,0,r,up)
    b.disc([0,0,-.349],r-.008,.59,0x4c4e50,'metal',40)
    for(let i=0;i<8;i++){
      const z=-.069-i*.041
      b.disc([0,0,z],r+.0002,.018,0x33373a,'rubber',32)
      b.detail(()=>b.disc([0,0,z+.008],r+.0016,.004,0x55585b,'rubber',36))
    }
    turned(b,[0,0,0],[[r,-.062],[r,-.011],[r-.003,-.005],[r-.006,-.003],[r-.014,-.003],
      [r-.017,-.006],[r-.017,-.01],[r-.05,-.021],[r*.475,-.049],[r*.35,-.052],
      [.029,-.053],[.029,-.065]],stainless,'metal',56)
    b.disc([0,0,-.049],r*.341,.022,0xc2bba8,'metal',30)
    b.disc([0,0,-.033],r*.299,.017,m.aluminum,'metal',20)
    annulus(b,[0,0,-.022],r*.305,r*.264,.005,m.silver,'metal',24)
    ringBolts(b,[0,0,-.022],r*.283,8,.00335)
    for(const s of pair){
      const x=s*.023
      b.disc([x,0,-.018],s<0?.018:.013,.021,m.nickel,'metal',6)
      b.disc([x,0,-.009],s<0?.014:.009,.018,m.silver,'metal',10)
      const out=x*(up>0?1.73:4.093)
      const level=up*(r+.041)
      plumbing(b,[[x,0,-.009],[x,0,.022],[out,level,.022],[out,level,-.117]],s<0?.0079:.0035)
      b.rod([out,level,-.112],[out,level,-.204],.012,m.tungsten,'metal',6)
      b.detail(()=>{
        const at=(t:number):XYZ=>[x*(1-t)+out*t,level*t,.022]
        b.rod(at(.063),at(.217),s<0?.012:.006,m.aluminum,'metal',6)
        b.rod(at(.091),at(.122),s<0?.0122:.0062,m.nickel,'metal',7)
      })
    }
  })
}

// Shallow stainless enclosure with connected hose elbows. Each hose
// has a ferrule at the box and a second quick disconnect at the rail.
export function manifold(b:Build,p:XYZ,levels:number,tint:Paint,number:number){
  b.at(p,()=>{
    const h=.082*levels+.028
    cover(b,[0,0,-.022],.256,h,.298,tint,'metal',.012)
    cover(b,[0,0,-.019],.248,h-.009,.009,tint,'metal',.004)
    for(const s of pair){
      cover(b,[s*.207,0,-.062],.046,h-.006,.14,m.nickel,'metal')
      for(const t of pair)screw(b,s*.115,t*(.5*h-.015),-.019,.0042)
    }
    for(let i=0;i<levels;i++){
      const y=.081*((levels-1)*.5-i)
      for(const s of pair){
        if(i===1&&levels===2&&s>0)continue
        const inner=s*.048,outer=s*.206
        const tint=(i+s+number)%2?0xdadacf:0x3e5242
        b.disc([inner,y,-.009],.022,.019,m.aluminum,'metal',6)
        b.disc([inner,y,.003],.015,.015,m.nickel,'metal',10)
        plumbing(b,[[inner,y,.004],[inner,y,.026],[s*.113,y,.026]],.0117)
        b.rod([s*.079,y,.026],[s*.115,y,.026],.017,m.nickel,'metal',9)
        b.rod([s*.084,y,.026],[s*.097,y,.026],.0179,m.aluminum,'metal',6)
        b.rod([s*.116,y,.026],[s*.129,y,.026],.0127,0xbeb18a,'paint',8)
        port(b,[outer,y-.011,-.062],.016,'hose')
        line(b,[[s*.123,y,.026],[s*.157,y+.005,.026],[s*.185,y+.012,.024],
          [s*.207,y-.002,.008],[outer,y-.011,-.018]],.0076,
          {color:tint,tags:i===0?[[.251,'J'+number]]:[],ties:[.683],tie:m.shell})
      }
    }
    for(const s of pair)b.box([s*.19,0,-.186],[.098,h,.144],0x655b42,'metal')
    warning(b,[0,0,-.01838],.071,'impact')
    b.detail(()=>{
      for(const d of pair)legend(b,[.066*d,(.5*h-.015)*d,-.01835],.063,.014,'FLUIDS','foil')
      stock(b,[.061,.049-.5*h,-.01865],.058,number)
    })
  })
}
