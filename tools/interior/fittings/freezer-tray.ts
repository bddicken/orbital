import {Build,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m,cover,screw} from './mechanical'
import {stock} from './markings'
import {polygon,sheet,stamp} from './punch'

// ESA's standard tray is 575 mm long. The insulated handle and pull
// attach to its forward end. Each removable box uses half its length.
const length=.575,shield=.061
const front=.026
const quadrant=['B','A','C','D']
const axis:XYZ=[0,0,1]

function address(b:Build,index:number){
  const location=quadrant[index]
  const plate=tile('MELFI '+location,199,74,g=>{
    g.fillStyle='#83817b';g.fillRect(0,0,199,74)
    g.fillStyle='#191a1b';g.textAlign='center'
    for(let i=0;i<4;i++){
      const x=25+i*49
      g.strokeStyle='#18191b';g.lineWidth=1.7
      g.strokeRect(x-23,2,45,69)
      g.font='bold 18px Helvetica';g.fillText(location+(i+1),x,23)
      for(let j=-11;j<=11;j+=2)g.fillRect(x+j,29,1+(j%3===0?1:0),23)
      g.font='11px Helvetica';g.fillText('TRAY',x,64)
    }
  })
  b.decal([0,-.033,.00064],.101,.035,plate)
}

function handle(b:Build,section:number,index:number){
  const a=.0041,r=.184
  const points=[[a,a]]
  for(let i=0;i<=16;i++){
    const t=.033+(Math.PI/2-.066)*i/16
    points.push([r*Math.cos(t),r*Math.sin(t)])
  }
  const shape=polygon(points)
  stamp(b,shape,-.005,shield-.005,m.shell)
  stamp(b,shape,-.002,.003,m.ceramic,'paint')
  for(const i of [0,1]){
    const x=i?.023:.164,y=i?.164:.023
    b.disc([x,y,-.0007],.014,.0038,m.nickel,'metal',15)
    b.disc([x,y,.0015],.012,.0024,0xd8c394,'soft',15)
  }
  b.at([.084,.084,-.00196],()=>{
    cover(b,[0,.001,.0013],.107,.048,.003,m.deck,'paint',.004)
    b.box([0,.001,.0017],[.091,.031,.002],0xbfb7a5,'soft')
    // Captive textile pull tab. Its bridge clears the nameplate.
    const curve=[[-.048,.002],[-.042,.0045],[-.038,.009],[-.028,.013],[.016,.014],[.03,.013],[.041,.004],[.048,.003]]
    for(let k=1;k<curve.length;k++){
      const [x,z]=curve[k-1],[u,v]=curve[k]
      b.quad([x,-.009,z],[u,-.009,v],[u,.011,v+.0008],[x,.011,z+.0008],0xc8c1b1,'soft')
    }
    for(const s of [-1,1]){
      b.box([s*.045,.001,.004],[.006,.024,.005],m.nickel,'metal')
      screw(b,s*.045,.002,.0065,.0021)
    }
    address(b,index)
    stock(b,[0,.048,.00063],.042,section*4+index)
  },[0,0,-Math.PI*.25])
}

function screen(b:Build){
  const panel=sheet(length-.006,.097)
  // A truss stiffens each side rail. Separate perforated inserts sit
  // behind the flanges with air gaps to the removable sample boxes.
  const pitch=.0646
  const mesh=sheet(length-.012,.084)
  for(let k=0;k<8;k++){
    const x=(k-3.5)*pitch
    const s=k%2?-1:1
    panel.holes.push(polygon([[-.049,-.032],[.049,-.032],[.05,-.027],[.004,.029],[0,.032],[-.005,.03],[-.05,-.027]]
      .map(([u,v])=>[x+u,v*s])))
    for(let row=0;row<5;row++){
      const n=7-row
      for(let j=0;j<n;j++){
        const a=x+(j-(n-1)*.5)*.0119,d=s*(-.026+row*.0102)
        mesh.holes.push(polygon(Array.from({length:6},(_,k)=>[
          a+.00412*Math.cos(k*TAU/6),d+.00412*Math.sin(k*TAU/6),
        ])))
      }
    }
  }
  stamp(b,panel,0,.0028,0x888989)
  stamp(b,mesh,-.0034,0,0xb1b2ab)
  for(const s of [-1,1]){
    b.box([0,.044*s,.0016],[length,.008,.004],s===1?m.gun:m.nickel,'metal')
    for(const d of [-1,1])screw(b,s*.272,d*.037,0,.0031)
  }
}

function cassettes(b:Build,serial:number){
  for(const i of [0,1]){
    const z=-shield-(.25+.5*i)*length
    const tint=[m.shell,0xbfb5a2,0xcbc6b5,m.aluminum][(serial+i)%4]
    // A lipped aluminium cassette, split lid and two small catches.
    b.box([.069,.056,z],[.115,.078,length*.49],tint,'metal')
    b.box([.069,.097,z],[.117,.005,length*.492],m.deck,'metal')
    for(const s of [-1,1]){
      b.box([.067,.101,z+s*.067],[.118,.004,.124],m.aluminum,'metal')
      b.box([.118,.105,z+s*.064],[.026,.006,.033],m.tungsten,'metal')
      b.box([.119,.109,z+s*.063],[.022,.004,.023],m.nickel,'metal')
      b.rod([.014,.105,z+s*.085],[.014,.105,z+s*.037],.0049,m.nickel,'metal',8)
      b.box([.036,.051,z+s*.141],[.031,.062,.003],m.iron,'metal')
    }
    b.at([.065,.1035,z-.07],()=>stock(b,[0,0,0],.066,serial*2+i),[-Math.PI/2,0,0])
    b.box([.054,.104,z+.068],[.043,.002,.011],serial%2?0x587e9f:0xb8883a)
  }
}

function basket(b:Build,serial:number){
  const mid=-shield-length*.5
  for(const s of [-1,1]){
    b.box([.069+s*.061,.012,mid],[.012,.012,length],m.nickel,'metal')
    b.box([.069+s*.061,.113,mid],[.011,.009,length],m.aluminum,'metal')
    b.box([.069+s*.061,.116,mid],[.007,.009,length-.018],m.gun,'rubber')
  }
  b.box([.068,.011,mid],[.125,.006,length-.004],m.nickel,'metal')
  b.box([.068,.061,-shield-length],[.122,.105,.006],m.iron,'metal')
  b.box([.068,.061,-shield],[.122,.105,.006],m.tungsten,'metal')
  b.box([.068,.061,mid],[.123,.106,.004],m.iron,'metal')
  b.at([.137,.061,mid],()=>screen(b),[0,Math.PI/2,0])
  // The straight spine slides in the central rail.
  b.box([.007,.061,mid],[.006,.105,length],m.tungsten,'metal')
  b.box([.0034,.066,mid],[.002,.032,length-.022],m.gun,'rubber')
  cassettes(b,serial)
}

export function removableTrays(b:Build,section:number,behind:string){
  for(let index=0;index<4;index++)b.at([0,0,-front],()=>{
    const name=behind+' '+quadrant[index]
    b.part({name,behind,labels:['Pull tray','Stow tray'],pivot:[0,0,0],axis,angle:0,
      shift:[0,0,.518],seconds:.99},d=>{
      handle(d,section,index)
      basket(d,4*(section-1)+index)
    })
  },[0,0,index*Math.PI/2])
}
