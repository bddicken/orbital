import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {inscription,legend,stock} from './markings'
import {rim} from './shell'
import {packet} from './packet'

const sides=[-1,1],brass=0xb29e6f

// Dimensions of the empty cavity (SSP 57000, active cold stowage).
// The slide system, restraint tabs and rear lead occupy part of it.
const depth=.419,width=.2587,height=.1725
const front=.002,end=front-depth,center=front-depth*.5
export function coldVolume(b:Build){
  b.box([0,0,end-.004],[width+.02,height+.02,.008],brass,'metal')
  for(const s of sides){
    b.box([s*(width*.5+.005),0,center],[.01,height,depth],brass,'metal')
    b.box([0,s*(height*.5+.005),center],[width+.02,.01,depth],brass,'metal')
    for(const k of sides){
      b.disc([s*.09,k*.045,end+.0012],.0073,.004,m.nickel,'metal',10)
      screw(b,s*.09,k*.045,end+.003,.004)
    }
    for(let j=-3;j<=3;j++){
      const y=j*.0217
      if(j!==0){
        b.box([s*.1258,y,center],[.007,.018,depth],0x968469,'metal')
        b.box([s*.12174,y+.006,center],[.00134,.0034,depth],m.silver,'metal')
      }
      b.detail(()=>{
        if(!(j%2))return
        for(const z of [-.015,-.195,-.39]){
          b.rod([s*.1207,y,z],[s*.125,y,z],.0039,m.nickel,'metal',7)
        }
      })
    }
    for(const k of [-1,0,1])for(let i=0;i<5;i++){
      const x=.069*k,z=-.054-i*.076
      b.box([x,.085*s,z],[.022,.003,.039],0xcac2aa,'soft')
    }
    // C channels hold both edges of a captive shelf.
    b.box([s*.1245,0,center],[.011,.02,depth],m.iron,'metal')
    for(const t of sides)b.box([s*.115,t*.0081,center],[.014,.0049,depth],m.nickel,'metal')
  }
  const path:XYZ[]=[]
  for(let i=-12;i<=12;i++){
    const t=i/12
    path.push([.114*t,.034-.084*t*t,end+.007])
  }
  b.cable(path,.0021,m.ceramic,'rubber',24,6)
  for(const i of [-10,0,10]){
    const [x,y,z]=path[i+12]
    b.box([x,y,z],[.011,.018,.013],m.nickel,'metal',.0017)
    screw(b,x,y+.004,z+.006,.0026)
  }
}

function cap(b:Build,x:number,z:number,i:number,s:number){
  const c=0xdcdcd3
  b.rod([x,.023,z],[x,.035,z],.0075,c,'paint',10)
  b.rod([x,.032,z],[x,.0339,z],.00785,i%4===1?0xbab8b2:0xb5c1cc,'paint',10)
  b.at([x,.0353,z],()=>{
    inscription(b,[0,0,0],.009,.008,['*'+String(1+i+s*18).padStart(2,'0')],c)
  },[-Math.PI/2,0,0])
}

// Two captured banks. Each white cap is a separate stepped cylinder.
// Bright numbering and angled lift tabs remain visible between rows.
function specimens(b:Build){
  for(const [s,x] of [-.051,.051].entries()){
    b.at([x,.004,-.114],()=>{
      b.box([0,.009,0],[.09,.02,.144],0x1d2024,'metal',.0021)
      for(const sign of sides){
        b.box([.042*sign,.021,0],[.005,.01,.143],0x32353a,'metal')
        b.box([0,.021,.07*sign],[.089,.01,.004],0x32353a,'metal')
        b.box([sign*.034,.018,.074],[.01,.009,.007],m.silver,'metal')
        screw(b,sign*.034,.018,.077,.0024)
        b.rod([sign*.029,.009,.082],[sign*.029,.031,.082],.004,m.nickel,'metal',7)
        b.box([sign*.029,.009,.079],[.011,.011,.011],m.tungsten,'metal')
      }
      b.rod([-.029,.031,.082],[.029,.031,.082],.0033,m.silver,'metal',9)
      for(let i=0;i<18;i++){
        const u=((i%3)-1)*.023,w=(2.5-Math.floor(i/3))*.022
        b.rod([u,.019,w],[u,.024,w],.0091,m.iron,'rubber',9)
        if(s===1&&(i===4||i===15||i===12)){
          b.rod([u,.023,w],[u,.0245,w],.007,m.black,'rubber',9)
        }else cap(b,u,w,i,s)
      }
      legend(b,[0,.011,.0726],.046,.012,s===0?'SERIES  A':'SERIES  B')
    })
  }
  for(let j=0;j<2;j++)for(const s of sides){
    const z=-.243-j*.096
    b.box([s*.049,.023,z],[.092,.038,.079],0xc6bca3,'soft',.004)
    b.box([s*.049,.043,z],[.09,.006,.076],m.ceramic,'soft',.002)
    b.at([s*.049,.0464,z],()=>stock(b,[0,0,0],.061,4+j+s),[-Math.PI/2,0,0])
    for(const t of sides)b.box([s*.049+.033*t,.047,z],[.009,.003,.079],0x404142,'soft')
  }
}

function pouch(b:Build){
  // Flat insulated pouches retained by two separate webbing straps.
  for(let j=0;j<2;j++){
    const z=-.112-j*.18
    b.at([0,.021,z],()=>{
      packet(b,.197,.159,j?'STOW   M3-02':'STOW   M3-01',d=>{
        for(let i=-1;i<=1;i++){
          const x=.047*i
          d.box([x,0,0],[.042,.113,.027],i?0xaeaead:0xddd3af,'soft',.004)
          stock(d,[x,.012,.01386],.037,19-i)
          d.box([x,-.042,.014],[.041,.006,.00174],j?m.green:m.blue)
        }
      },j+5)
    },[-Math.PI/2,0,0])
    for(const s of sides){
      const x=s*.047
      for(const side of sides)b.box([side*.1,.022,z+x],[.004,.04,.014],m.seal,'soft')
      b.box([0,.042,z+x],[.201,.004,.014],m.gun,'soft')
      b.box([.072,.045,z+x],[.021,.004,.022],0xbcb9b4,'metal')
      b.box([.072,.047,z+x],[.017,.003,.013],m.gun,'soft')
    }
  }
}

export function merlinShelf(b:Build,id:number){
  const name='MERLIN '+id
  b.part({name:name+' shelf',behind:name,pivot:[0,0,-.022],axis:[1,0,0],
    angle:0,shift:[0,0,.233],labels:['Extend shelf','Stow shelf'],seconds:1.12},d=>{
    d.box([0,0,-.208],[.233,.0072,.375],0x92816d,'metal')
    for(const s of sides){
      d.box([.114*s,0,-.208],[.007,.009,.377],m.nickel,'metal')
      d.box([.105*s,.009,-.208],[.003,.014,.374],brass,'metal')
    }
    cover(d,[0,.002,-.016],.214,.012,.006,0xb4a48a,'metal',.0025)
    for(const s of sides)screw(d,s*.094,0,-.016,.003)
    d.box([0,0,-.013],[.059,.018,.005],m.silver,'metal')
    rim(d,[0,0,-.004],.054,.018,.0039,.0035,.007,0x665e55,'metal',3)
    d.box([0,.004,-.004],[.037,.003,.005],m.silver,'metal')
    if(id===5)specimens(d)
    else pouch(d)
  })
}
