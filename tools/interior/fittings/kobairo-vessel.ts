import {Build,TAU,type XYZ} from '../mesh'
import {shapeWindow} from './kobairo-window'
import {annulus,turned} from './rings'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {stock} from './markings'
import {port} from './ports'
import {line,plumbing} from './lines'
import {rim} from './shell'
import {Routing} from './routing'
import {entryX,entryZ} from './kobairo-exchange'

const pair=[-1,1],alu=0xb8b8b3,steel=0x8f918c,brass=0x977034
const chamber=0x4a4841

// Three removable annular heaters sit on the same axis as the clamp
// and floor penetration above. No plate or cap intersects the bore.
function heater(b:Build,y:number,height:number,id:number){
  const length=height*.5
  b.at([entryX,y,entryZ],()=>{
    b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.071,-length],[.073,-length+.006],[.073,length-.006],
        [.071,length],[.032,length],[.031,length-.001],[.031,-length]],alu,'machined',32)
      turned(b,[0,0,0],[[.031,-length+.002],[.031,length-.002],[.025,length-.002],
        [.024,length-.003],[.024,-length+.003],[.025,-length+.002]],0xaca584,'paint',28)
      annulus(b,[0,0,length-.009],.076,.071,.011,m.nickel,'machined',32)
      annulus(b,[0,0,-length+.021],.076,.071,.011,m.nickel,'machined',32)
      for(const sign of pair){
        annulus(b,[0,0,(length-.009)*sign+.002],.075,.071,.004,
          id===1?m.gun:0x635747,'metal',24)
        for(let j=0;j<8;j++){
          const a=j*TAU/8
          const x=.066*Math.cos(a),yy=.066*Math.sin(a)
          b.rod([x,yy,sign*(length-.017)],[x,yy,sign*(length+.0035)],.0037,m.tungsten,'metal',6)
          b.detail(()=>{
            if(j%2)return
            b.rod([x,yy,sign*(length+.003)],[x,yy,sign*(length+.006)],.004,brass,'metal',8)
            if(j===0)annulus(b,[0,0,sign*length+.0007],.06,.059,.0013,steel,'metal',24)
          })
        }
      }
      b.detail(()=>{
        for(let j=0;j<8;j++){
          const z=(j-3.5)*.0041
          annulus(b,[0,0,z],.0248,.0233,.0028,0x837362,'metal',24)
        }
      })
    },[-Math.PI/2,0,0])
    b.box([.006,0,.071],[.041,height*.78,.012],steel,'metal')
    cover(b,[.009,0,.082],.036,height*.44,.007,alu,'metal',.005)
    grab(b,[.009,0,.083],height*.37,.026,.0053,alu,true)
    const yTag=-.29*height
    b.detail(()=>{
      stock(b,[.006,yTag,.0776],.032,id)
      for(const s of pair)screw(b,-.01,.33*height*s,.077,.0033)
    })
    b.box([-.058,.012,.053],[.031,.052,.042],chamber,'metal')
    b.box([-.063,-.027,.039],[.03,.053,.042],0x776f60,'metal')
    cover(b,[.067,0,.049],.027,.063,.046,m.nickel,'metal')
    studs(b,[.067,0,.049],.019,.051)
    b.box([0,0,-.082],[.125,.07,.061],steel,'metal')
    for(const s of pair){
      b.box([s*.061,0,-.12],[.052,.079,.024],m.tungsten,'metal')
      b.box([s*.056,.028,-.129],[.043,.009,.048],m.aluminum,'metal')
      b.box([s*.07,-.028,-.143],[.026,.008,.041],alu,'metal')
    }
  })
}

function rail(b:Build){
  // Linear bearings, long drive screws and their motors behind the
  // visible heater stack. The furnace is cold for this display.
  b.box([0,-.343,-.39],[.416,.715,.063],0x6b695a,'metal')
  for(const s of pair){
    const x=s*.061+entryX
    b.box([x,-.347,-.327],[.057,.709,.065],0x71695a,'metal')
    b.rod([x,-.646,-.297],[x,.04,-.297],.009,m.silver,'machined',12)
    b.rod([x+s*.031,-.643,-.315],[x+s*.031,.039,-.315],.008,alu,'machined',14)
    b.box([x,-.614,-.27],[.096,.081,.139],m.tungsten,'metal')
    b.rod([x,-.616,-.219],[x,-.616,-.132],.037,m.nickel,'machined',20)
    b.disc([x,-.616,-.125],.029,.015,m.gun,'machined',18)
    b.disc([x,-.616,-.116],.01,.009,m.silver,'metal',6)
    for(let j=0;j<6;j++){
      screw(b,x+.026*Math.cos(j*TAU/6),-.616+.026*Math.sin(j*TAU/6),-.117,.0026)
    }
  }
  b.disc([.109,-.619,-.208],.03,.083,m.nickel,'machined',18)
  for(let j=0;j<3;j++){
    const x=.023+j*.054
    b.rod([x,-.601,-.183],[x,-.60,-.163],.0085,alu,'metal',8)
  }
}

function leads(b:Build,levels:number[]){
  const guides=new Routing()
  for(const [i,y] of levels.entries()){
    const control:XYZ=[entryX+.067,y,.049+entryZ]
    const returnPort:XYZ=[.153,y+.041,-.102]
    port(b,control,.009,'plug')
    port(b,returnPort,.009,'plug')
    guides.add([[control[0],y,control[2]+.024],[.062,y-.047,-.057],
      [.106,y-.052,-.06],[.137,y-.029,-.072],[.153,y+.041,-.078]],.0063,
      path=>line(b,path,.006,{jacket:'fabric',color:0xc9c2aa,ties:[.228,.713],tie:0xbdb9aa,tags:[[.482,'E-'+(i+1)]]}))
    cover(b,[.15,y+.02,-.102],.058,.101,.192,steel,'metal')
    for(const s of pair){
      const source:XYZ=[entryX-.058,y+.012+s*.013,entryZ+.074]
      const dest:XYZ=[-.166,y+.033*s,-.122]
      b.box([dest[0],dest[1],-.193],[.041,.046,.142],alu,'metal')
      port(b,source,.0089,'hose')
      port(b,dest,.0089,'hose',s)
      const flex:XYZ[]=[[source[0],source[1],source[2]+.024],
        [-.101,y+.012+s*.043,-.056],[-.129,y+.002+s*.064,-.055],
        [-.153,y+.053*s,-.072],[dest[0],dest[1],dest[2]+.024]]
      guides.add(flex,.0057,path=>line(b,path,.0053,{jacket:s>0?'braid':'insulation',color:s>0?0xaead9e:0xd6d4c7,
        ties:[.23,.72],tie:0xcabf9a}))
    }
  }
  plumbing(b,[[.16,-.629,-.162],[.149,-.61,-.1],[.131,-.562,-.072],[.114,-.504,-.095],[.115,-.472,-.161]],.0076)
  const {gap,which}=guides.render()
  if(gap<0)throw Error('Heater jumper '+which+' overlap')
}

export function vessel(b:Build){
  const levels=[-.056,-.235,-.467]
  for(const [i,y] of levels.entries())heater(b,y,[.13,.188,.201][i],i)
  rail(b)
  leads(b,levels)
  b.box([0,-.686,-.3],[.437,.031,.568],m.iron,'metal')
  for(const s of pair){
    b.box([s*.209,-.319,-.282],[.019,.723,.519],m.tungsten,'metal')
    b.box([s*.184,-.322,-.059],[.042,.718,.087],m.iron,'metal')
    b.box([0,-.322+s*.337,-.042],[.348,.043,.054],m.nickel,'metal')
  }
  rim(b,[0,-.322,-.008],.397,.712,.074,.04,.024,alu,'metal',7)
  rim(b,[0,-.322,-.005],.351,.659,.053,.014,.012,0x786955,'rubber',6)
  b.detail(()=>{
    for(const s of pair)for(let j=-4;j<=4;j++){
      screw(b,s*.182,-.322+j*.067,-.008,.0045,true)
      screw(b,j*.032,-.322+s*.342,-.008,.0047,true)
    }
  })
  b.light([.11,-.228,-.089],.044,[1,.828,.719])
  b.light([-.114,-.479,-.072],.022,[.79,.863,1])
  b.at([0,-.322,0],()=>shapeWindow(b))
}
