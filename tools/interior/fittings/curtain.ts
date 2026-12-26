import {Build,type Paint,type XYZ} from '../mesh'
import {metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {pad,webbing} from './restraints'

// A quilted service cover with a stitched hem and two pull tabs. The
// line of top fixings stays in the rack as the crew lifts the cover.
export function curtain(b:Build,p:XYZ,w:number,h:number,name:string,caption:string,serial:number,
  tint:Paint=0xdadbd5,labels:[string,string]=['Lift cover','Lower cover'],dress?:(d:Build)=>void){
  b.at(p,()=>{
    const x=w*.5,y=h*.5,hinge=y+.006
    b.box([0,hinge,-.026],[w+.003,.018,.029],m.nickel,'metal')
    for(const s of [-1,1]){
      for(const k of [0,1,2])screw(b,(.09+.31*k)*s*x,hinge,-.0112,.0037)
      for(const k of [-1,1]){
        const c=s*(x-.046)+.0264*k
        b.box([c,hinge,-.002],[.011,.008,.022],m.aluminum,'metal')
        b.rod([c-.0058,hinge,.008],[c+.0058,hinge,.008],.0042,m.nickel,'metal',10)
      }
    }
    b.part({name,pivot:[0,hinge,.008],axis:[1,0,0],angle:-1.896,shift:[0,0,0],seconds:.82,labels},d=>{
      const hem=0xc4c5bc
      const rows:XYZ[][]=[]
      const point=(u:number,v:number):XYZ=>{
        const k=Math.min(1,(1-u*u)*4)*Math.min(1,(1-v*v)*4)
        const folds=.00154*Math.cos(u*10+v*3)+.0014*Math.sin(21*u-8*v)+.00072*Math.sin(38*u+v*11)
        const pulls=.003*Math.sin(75*u-15*v)*Math.abs(v)**5
        const z=.007+.0056*k+(folds+pulls)*k+.0027*Math.exp(-5*(1+v))
        return [x*u,y*v,z]
      }
      const U=closeGrid(44,x),V=closeGrid(21,y)
      for(const v of V){
        const col=U.map(u=>point(u,v))
        const right=col[col.length-1],left=col[0]
        const back=col.map(([px,py,pz]):XYZ=>[px,py,pz-.0125]).reverse()
        rows.push([...col,[x+.0028,right[1],right[2]-.0062],...back,[-x-.0028,left[1],left[2]-.0062]])
      }
      const n=U.length
      d.loft(rows,(i,j)=>(i<=1||i>=V.length-3||j<2||j>=n-3&&j<=n+2||j>=n*2-1)?hem:tint,'soft')
      for(const s of [-1,1]){
        const row=rows[s===1?rows.length-1:0]
        const back=(i:number)=>row[2*n-i]
        for(let j=0;j<n-1;j++){
          const a=s===1?j:j+1,c=s===1?j+1:j
          d.quad(row[a],row[c],back(c),back(a),hem,'soft')
        }
        const u=s*(1-.012/x),v=s*(1-.015/y)
        d.cable(U.map(a=>point(a,v)),.00083,0xa8a99f,'soft',34,5)
        d.cable(V.map(a=>point(u,a)),.00078,0x9e9f98,'soft',24,5)
        d.rod([s*(x-.066),hinge,.008],[s*(x-.026),hinge,.008],.0046,m.aluminum,'metal',10)
        for(const sign of [-1,1]){
          const px=s*(x-.046)+sign*.0112
          d.box([px,y-.005,.0076],[.016,.03,.007],0xc6c4b6,'soft')
        }
        const tab=s*(x-.088)
        pad(d,[tab,-y+.039,.0134],.078,.044,0xa1a199)
        webbing(d,[tab,-y+.037,.017],.061,.023,0,0x324d67,.028,.9)
      }
      const width=Math.min(w*.447,.291)
      if(dress)dress(d)
      else{
        d.box([-.046,.072*h,.0158],[width,.051,.0036],m.tape,'soft')
        legend(d,[-.046,.073*h,.018],width-.007,.042,caption)
      }
      stock(d,[x-.081,y-.057,.0174],.089,serial)
      d.at([0,-.117*h,-.007],()=>{
        d.box([0,0,0],[width,.082,.004],m.tape,'soft')
        legend(d,[0,.009,.00235],width-.015,.032,caption)
        legend(d,[0,-.018,.00235],width*.834,.018,'SECURE AFTER USE','red')
      },[Math.PI,0,0])
    })
  })
}

function closeGrid(count:number,half:number){
  const edge=Math.min(.022/half,.14)
  return [-1,-1+edge*.32,...Array.from({length:count+1},(_,i)=>(2*i/count-1)*(1-edge)),1-edge*.32,1]
}
