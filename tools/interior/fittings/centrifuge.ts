import {Matrix4,RingGeometry} from 'three'
import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock} from './markings'
import {dataSocket} from './ports'
import {annulus} from './rings'

const pair=[-1,1]
const aluminum=0xb7bdbd,grey=0x909a9c
const port=0x234c55

function turntable(d:Build){
  const z=-.307
  // A 350 mm faceplate with four empty canister positions, turned
  // boss, keyed connectors and a cylindrical spindle down the centre.
  d.disc([0,0,z-.017],.174,.033,m.nickel,'machined',52)
  d.disc([0,0,z],.1719,.005,0xa8b1b0,'machined',52)
  const face=new RingGeometry(.012,.1741,64,10)
  const uv=face.getAttribute('uv'),pos=face.getAttribute('position')
  for(let i=0;i<uv.count;i++)uv.setXY(i,.62+pos.getX(i),.5+pos.getY(i))
  d.piece(face,new Matrix4().makeTranslation(0,0,z+.0032),aluminum,'machined')
  face.dispose()
  annulus(d,[0,0,z+.004],.175,.17,.036,0x99a09e,'machined',52)
  d.disc([0,0,z-.043],.13,.023,m.tungsten,'machined',38)
  d.disc([0,0,z-.056],.122,.027,m.nickel,'machined',34)
  d.disc([0,0,z+.005],.077,.01,grey,'machined',32)
  for(let j=0;j<4;j++){
    d.at([0,0,z+.0033],()=>{
      for(const s of pair){
        screw(d,s*.054,.146,0,.0044)
        screw(d,s*.069,.088,0,.00356)
      }
      d.box([0,.106,.002],[.064,.041,.004],m.silver,'metal')
      for(const k of [-1,1]){
        const y=.106+.0097*k
        dataSocket(d,[0,y,.0042],.047,15)
        d.box([0,y,.012],[.032,.0088,.001],port)
        for(let i=0;i<8;i++)d.box([.0036*(i-3.5),y-.0012,.01291],[.001,.001,.001],0xdaaf68,'metal')
      }
      for(const k of pair){
        d.box([k*.052,.106,.003],[.0045,.028,.005],m.tungsten,'metal')
        d.box([.054*k,.107,.006],[.008,.013,.006],m.aluminum,'metal')
      }
      const slot=(j+2)%4+1
      legend(d,[0,.139,.00061],.052,.012,'CAN – '+slot,'foil')
      d.at([.088,.11,.00061],()=>legend(d,[0,0,0],.042,.009,'CAN – '+slot),[0,0,-.661])
      d.box([0,.064,.012],[.038,.012,.018],m.aluminum,'metal')
      for(const k of pair)screw(d,k*.013,.064,.022,.0024)
    },[0,0,j*TAU/4])
  }
  d.disc([0,0,z+.067],.054,.116,aluminum,'machined',36)
  for(const [u,r,length,tint] of [
    [.019,.058,.012,grey],[.12,.057,.012,m.nickel],[.134,.034,.028,m.silver],
    [.172,.032,.067,grey],[.203,.037,.052,aluminum],[.248,.042,.052,grey],
  ])d.disc([0,0,z+u],r,length,tint,'machined',28)
  for(let j=0;j<6;j++){
    const a=TAU*(j+.5)/6
    d.at([0,0,z],()=>{
      screw(d,.045,0,.125,.0034)
      for(const u of [.034,.061,.092]){
        d.rod([.051,0,u],[.057,0,u],.0047,m.nickel,'metal',6)
        d.rod([.056,0,u],[.058,0,u],.0024,m.iron,'metal',6)
      }
    },[0,0,a])
  }
}

function support(d:Build){
  // Cast forward support with the stepped fins and drilled feet visible
  // in the front of the open rack. Gaps between both cheeks are open.
  d.box([0,-.184,-.073],[.193,.018,.1],grey,'metal',.004)
  d.box([0,-.081,-.082],[.137,.173,.027],m.nickel,'metal')
  d.box([0,-.031,-.067],[.138,.117,.044],grey,'metal',.005)
  for(let i=-2;i<=2;i++){
    const x=i*.034,h=.197+(2-Math.abs(i))*.012
    const top=h-.181
    d.box([x,.5*h-.181,-.055],[.008,h,.09],aluminum,'metal',.003)
    for(const y of [top-.017,-.046,-.163]){
      d.rod([x-.007,y,-.026],[x+.007,y,-.026],.0062,grey,'metal',6)
      d.rod([x-.0078,y,-.026],[x+.0078,y,-.026],.0032,m.iron,'metal',6)
    }
    d.rod([x,-.169,-.024],[x,-.188,-.024],.0054,m.silver,'metal',8)
  }
  for(const s of pair){
    d.box([.077*s,-.104,-.058],[.009,.149,.068],aluminum,'metal')
    d.at([.082*s,-.084,-.055],()=>{
      stock(d,[0,.036,.001],.047,s)
      for(const k of pair)screw(d,.009*k,-.043,.0006,.0036)
    },[0,s*Math.PI*.5,0])
  }
}

export function rotor(b:Build,behind:string){
  const fixed:XYZ=[.141,.198,-.139],moving:XYZ=[-.021,.198,-.404]
  b.box([.153,.208,-.153],[.084,.008,.052],aluminum,'metal')
  b.box([.141,.198,-.152],[.021,.024,.029],m.gun,'rubber')
  for(const s of pair){
    b.box([s*.194,-.191,-.268],[.013,.032,.522],m.tungsten,'metal')
    b.box([s*.201,-.162,-.302],[.014,.017,.437],m.aluminum,'metal')
    b.box([s*.194,-.174,-.217],[.011,.011,.408],grey,'metal')
    for(let i=0;i<4;i++)b.rod([s*.188,-.173,-.135-i*.086],
      [s*.187,-.173,-.135-i*.086],.0041,m.iron,'metal',7)
  }
  b.part({name:'CBEF turntable',labels:['Extend rotor','Stow rotor'],
    pivot:[0,0,-.178],axis:[0,0,1],shift:[0,0,.456],angle:0,seconds:1.202,behind,
    carrier:{fixed,moving,lead:.032}},d=>{
    d.box([0,-.195,-.251],[.369,.015,.463],grey,'metal')
    d.box([0,-.185,-.25],[.336,.005,.445],aluminum,'metal')
    for(const s of pair){
      d.box([s*.181,-.186,-.249],[.009,.031,.466],aluminum,'metal')
      d.box([s*.184,-.18,-.24],[.004,.005,.406],m.tungsten,'metal')
      d.box([s*.14,-.181,-.229],[.02,.004,.241],m.nickel,'metal')
      d.box([s*.141,-.19,-.017],[.071,.029,.014],m.silver,'metal')
      d.box([s*.036,-.025,-.407],[.015,.32,.041],m.tungsten,'metal')
      for(const j of [-1,0,1])screw(d,s*.136+.017*j,-.19,-.0098,.0045)
    }
    d.disc([0,0,-.383],.084,.045,grey,'machined',24)
    d.box([-.021,.118,-.411],[.017,.169,.017],aluminum,'metal')
    d.box([-.021,.194,-.417],[.027,.024,.03],m.gun,'rubber')
    d.box([0,-.137,-.419],[.137,.091,.079],0x817d78,'metal')
    turntable(d)
    support(d)
    cover(d,[0,-.19,-.006],.192,.032,.017,m.aluminum,'metal',.005)
    studs(d,[0,-.19,-.006],.173,.018,false,.003)
    legend(d,[0,-.19,-.00558],.135,.018,'TURN TABLE','foil')
  })
}
