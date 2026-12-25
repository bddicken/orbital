import {Build,type Paint,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {inscription,stock,warning} from './markings'
import {port,toggle,dataSocket} from './ports'
import {pad} from './restraints'

export const pair=[-1,1],bone=0xd4d3c8,alloy=0xb4b4af,blue=0x186598
// Nominal visible front is 934 x 1600 mm within the ISPR rails. Here
// +Z is out into the aisle, with the zero plane on the payload faces.
export function columbusBay(b:Build,name:string,w:number,h:number,depth:number,draw:()=>void,divider=true){
  b.fitting(name,[0,0,.126],w,h,()=>{
    cover(b,[0,0,-depth],.941,h-.007,.025,0x575853,'metal')
    for(const s of pair){
      b.box([.466*s,0,-depth*.5],[.011,h-.002,depth],m.iron,'metal')
      b.box([0,s*.801,-depth*.5],[.931,.008,depth],m.nickel,'metal')
    }
    for(const x of divider?[-.461,0,.461]:[-.461,.461]){
      b.box([x,0,-.007],[.014,1.603,.029],m.nickel,'metal')
      if(x===0)b.box([0,0,-depth*.5],[.012,1.603,depth],m.iron,'metal')
      b.detail(()=>{
        for(let j=-17;j<=17;j++)screw(b,x,j*.0457,.008,.0038,j%6===2)
      })
    }
    draw()
  })
}

export function door(b:Build,x:number,y:number,w:number,h:number,tint:Paint=bone,z=0){
  cover(b,[x,y,z-.004],w-.001,h-.001,.031,m.gun,'metal',.004)
  cover(b,[x,y,z],w-.004,h-.005,.014,tint,'paint',.006)
  studs(b,[x,y,z],w-.031,h-.028,true,.00347)
}

export function clasp(b:Build,p:XYZ,s:number,r=1){
  b.at(p,()=>{
    b.box([0,0,.004],[.034*r,.059*r,.01],m.tungsten,'metal')
    cover(b,[0,0,.013],.029*r,.054*r,.011,alloy,'metal',.004)
    b.box([0,0,.015],[.017*r,.039*r,.006],m.gun,'rubber')
    b.rod([0,-.018*r,.019],[0,.018*r,.019],.0061*r,m.silver,'metal',12)
    b.rod([-.006*r,.003,.019],[.022*s*r,.003,.02],.0067*r,m.nickel,'metal',10)
    b.detail(()=>{
      for(const d of pair){
        screw(b,.007*s,.023*d*r,.013,.002*r)
        b.rod([0,d*.014*r,.019],[0,d*.019*r,.019],.0078*r,m.aluminum,'metal',9)
      }
    })
  })
}

export function bin(b:Build,x:number,y:number,h:number,text:string,id:number,caution=false){
  const color=id%3?bone:0xd8d6d0
  door(b,x,y,.445,h,color)
  for(const s of pair)clasp(b,[x+s*.203,y,0],s)
  if(h>.211){
    const sign=id%2?1:-1
    for(const s of pair)for(const t of pair)pad(b,[x+s*.144,y+t*h*.298,.001],.037,.034)
    grab(b,[x-.153*sign,y,0],.117,.034,.008,m.aluminum,true)
    stock(b,[x+.063*sign,y+h*.156,.00068],.095,id)
    inscription(b,[x,y-.018,.00074],.212,.023,['*'+text],color)
  }else{
    stock(b,[x-.096,y+.021,.00068],.114,id)
    inscription(b,[x-.096,y-.019,.0007],.151,.023,['*'+text],color)
    if(caution)warning(b,[x+.086,y,.00072],.118)
    else{
      grab(b,[x+.102,y,0],.103,.026,.006,m.nickel)
      pad(b,[x+.023,y,.001],.022,.039)
    }
  }
}

export function patchPanel(b:Build,x:number,y:number,width:number,height:number,n:number,title:string,kind=0){
  door(b,x,y,width,height)
  const dy=height*.217
  inscription(b,[x,y+.332*height,.00072],width*.682,Math.min(.019,height*.139),['*'+title],bone)
  for(let i=0;i<n;i++){
    const dx=(width-.036)/n,u=x+dx*(i-(n-1)*.5)
    const r=Math.min(.0174,.225*dx,height*.116)
    if(kind===1)toggle(b,[u,y-.1*height,0],Math.min(r*.57,.0073),i%3!==1)
    else if(kind===2&&i===n-1)dataSocket(b,[u,y-.103*height,0],dx*.739)
    else port(b,[u,y-.102*height,0],r,i%4===3?'signal':i%4===1?'power':'blank',i%2?-1:1)
    if(height>.12)b.detail(()=>inscription(b,[u,y+dy*.599,.00072],dx*.52,.01,['J'+(i+1)],bone))
  }
}
