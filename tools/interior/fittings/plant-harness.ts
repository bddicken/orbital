import {Build,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {dataPin,powerPin,coolantPin} from './utilities'
import {line} from './lines'
import {Routing} from './routing'
import {port} from './ports'

const amber=0xe49b1a
const green=0x1a8252
type Jacket=Parameters<typeof line>[3]

// Turn a lead immediately after the receptacle. The flare, hexagonal
// shoulder, crimp and straight strain relief share the same exit axis.
function elbow(b:Build,at:XYZ,r:number,angle:number,fluid=false):XYZ{
  const [x,y,z]=at
  const rise=r*(fluid?3.73:3.49)
  const c=Math.cos(angle),s=Math.sin(angle)
  const along=(d:number,h=rise):XYZ=>[x+c*r*d,y+s*r*d,z+h]
  port(b,at,r,fluid?'hose':'plug',c<0?-1:1)
  b.cable([along(0,r*2.47),along(.039,rise-r*.461),along(.174,rise-r*.165),
    along(.521),along(1.336)],r*.62,m.aluminum,'metal',7,10)
  b.rod(along(.93),along(1.48),r*.759,m.nickel,'metal',6)
  b.rod(along(1.48),along(2.31),r*.602,m.silver,'metal',10)
  b.rod(along(2.14),along(2.326),r*.64,m.iron,'metal',9)
  b.detail(()=>{
    for(let i=0;i<3;i++)b.rod(along(1.62+i*.174),along(1.682+i*.174),r*.635,m.nickel,'metal',10)
  })
  return along(2.27)
}
function trunk(b:Build,routing:Routing,from:XYZ,via:XYZ[],to:XYZ,r:number,spec:Jacket){
  routing.add([from,...via,to],r*1.071,path=>line(b,path,r,spec))
}

function loadPower(b:Build,net:Routing){
  for(let i=0;i<4;i++){
    const x=powerPin[i],a=-.433+.047*i
    const head=elbow(b,[x,.06,.0064],.0161,i<1?2.478:2.653+.079*i)
    const foot=elbow(b,[a,-.046,.008],.0137,[-2.126,2.08,1.496,.908][i])
    // Four service loops run above the door in a bound harness.
    const path:XYZ[][]=[
      [[-.423,.102,.073],[-.467,.115,.103],[-.497,.092,.126],[-.501,.008,.134],
        [-.49,-.087,.147],[-.468,-.118,.115],[-.454,-.105,.062]],
      [[-.235,.106,.081],[-.327,.116,.127],[-.426,.101,.154],[-.46,.077,.16],
        [-.476,.021,.136],[-.448,.015,.074],[-.415,-.002,.057]],
      [[.104,.093,.079],[-.078,.111,.139],[-.354,.114,.158],[-.424,.081,.175],
        [-.401,.031,.124],[-.354,.007,.064]],
      [[.266,.083,.08],[.123,.091,.123],[-.076,.099,.16],[-.354,.096,.166],
        [-.421,.062,.178],[-.371,.014,.127],[-.266,.028,.099],[-.268,-.008,.06]],
    ]
    trunk(b,net,head,path[i],foot,.0081,{
      jacket:'tracer',sleeves:[[.93,.048,amber]],index:4+i,
      ties:i<2?[.334,.57]:[.246,.564,.692],
      tags:[[i===0?.457:i===1?.198:.375,i===2?'ER 5   •   J1':'serial']],
    })
  }
}

function data(b:Build,net:Routing){
  for(let i=0;i<4;i++){
    const head=elbow(b,[dataPin[i],.06,.0064],.0143,[2.72,2.274,2.91,2.95][i])
    const foot=elbow(b,[[-.432,-.374,-.32,-.222][i],i<3?-.336:-.041,.008],.014,
      [-2.634,-.903,-1.694,-2.006][i])
    const path:XYZ[][]=[
      [[-.481,.101,.093],[-.507,.068,.145],[-.504,-.112,.167],[-.508,-.298,.136],
        [-.491,-.365,.091],[-.475,-.357,.058]],
      [[-.301,.135,.11],[-.429,.126,.142],[-.488,.023,.154],[-.489,-.191,.124],
        [-.476,-.38,.153],[-.422,-.497,.125],[-.337,-.473,.084],[-.339,-.397,.057]],
      [[.035,.089,.09],[-.172,.133,.126],[-.399,.113,.131],[-.49,.059,.127],
        [-.517,-.091,.136],[-.493,-.45,.143],[-.389,-.623,.141],[-.244,-.611,.122],
        [-.22,-.446,.117],[-.316,-.418,.079],[-.324,-.387,.058]],
      [[.21,.093,.088],[.11,.123,.117],[-.162,.129,.155],[-.293,.08,.131],[-.333,.039,.103],
        [-.336,-.199,.104],[-.247,-.281,.132],[-.213,-.195,.089],[-.247,-.111,.06]],
    ]
    trunk(b,net,head,path[i],foot,i===2?.0087:.00696,{
      jacket:i===1?'insulation':'tracer',color:i===1?0xdddaca:0x25262a,
      ties:i===3?[.239,.523,.738]:[.283,.517,.735],index:12+i,
      tags:[[i===2?.614:.379,'serial'],[.83,i===2?'DATA   J4':'ER 5  /  J2']],
      sleeves:[[.942,.044,amber]],
    })
  }
}

function thermal(b:Build,net:Routing){
  for(let i=0;i<2;i++){
    const head=elbow(b,[coolantPin[i],.063,.005],.0192,2.579+i*.234,true)
    const foot=elbow(b,[-.221,i===0?-.493:-.547,.008],.0156,i===0?1.445:-1.359,true)
    const path:XYZ[][]=[
      [[-.159,.122,.093],[-.305,.144,.148],[-.416,.124,.183],[-.475,-.018,.202],
        [-.452,-.241,.231],[-.401,-.336,.243],[-.299,-.359,.223],
        [-.238,-.365,.158],[-.214,-.409,.073]],
      [[-.038,.097,.095],[-.144,.115,.168],[-.389,.123,.191],[-.467,.085,.203],
        [-.514,-.091,.206],[-.522,-.46,.193],[-.384,-.705,.2],[-.244,-.71,.169],
        [-.198,-.652,.098],[-.207,-.608,.069]],
    ]
    trunk(b,net,head,path[i],foot,.00853,{
      jacket:'braid',index:2+i,tags:[[.21,'serial'],[.691,i===0?'MTL   SUPPLY':'MTL   RETURN']],
      sleeves:[[.398,.027,green],[.763,.025,green]],ties:[.315,.525,.862],
    })
  }
  const fresh=elbow(b,[-.222,-.251,.008],.0122,-1.218,true)
  const tank=elbow(b,[-.162,-.694,.003],.0139,2.07,true)
  trunk(b,net,fresh,[[-.21,-.347,.065],[-.277,-.448,.147],
    [-.236,-.573,.118],[-.188,-.635,.059]],tank,.0054,{
    jacket:'braid',tags:[[.684,'WATER']],sleeves:[[.15,.022,green]],
  })
}

function reservoir(b:Build,net:Routing){
  for(const [i,x] of [-.426,-.39,-.353,-.318].entries()){
    const u=-.388+i*.047
    const end=elbow(b,[u,-.65,.003],.0123,.91+.41*i)
    trunk(b,net,[x,-.537,.032],[[x,-.562,.033],[x,-.572,.073],[u,-.576,.12],
      [end[0],-.587,.091],[end[0],-.606,.057]],end,.00587,{
      jacket:i===3?'braid':'tracer',sleeves:[[.16,.021,i<2?m.tape:green]],ties:[.484],
    })
  }
  for(let i=0;i<3;i++){
    const u=-.41+.082*i
    const a=elbow(b,[u,-.856,.005],.0163,1.431,i===1)
    const z=i===2?.145:.121
    const x=-.386+.068*i
    const end=elbow(b,[x,-.739,.003],.0135,-1.397,i===1)
    trunk(b,net,a,[[u+.02,-.788,.094],[x+.049,-.791,z],[x+.023,-.812,z+.032],
      [x-.038,-.821,z+.017],[x-.03,-.797,.099],[x,-.788,.063]],end,.0099,{
      jacket:i===0?'tracer':i===1?'braid':'ribbed',index:9+i,tags:[[.401,'serial']],
    })
  }
  const feed=elbow(b,[-.222,-.096,.008],.015,-1.192)
  const connection=elbow(b,[-.205,-.738,.003],.0142,-2.79)
  trunk(b,net,feed,[[-.199,-.188,.074],[-.215,-.364,.106],[-.244,-.583,.142],
    [-.312,-.735,.159],[-.298,-.771,.107],[-.256,-.761,.058]],connection,.0096,
    {jacket:'tracer',sleeves:[[.049,.052,amber]],ties:[.215,.596],index:19,tags:[[.481,'serial']]})
}

export function plantHarness(b:Build){
  const net=new Routing((p,r)=>{
    // Leave clearance around the rotating glass door and its insulation.
    if(p.y<.026&&p.y>-.673&&p.x<0)p.x=Math.min(-.18-r,p.x)
    if(p.x>-.397&&p.y>.032)p.y=Math.min(p.y,.167-r)
  })
  loadPower(b,net)
  data(b,net)
  thermal(b,net)
  reservoir(b,net)
  const {gap,which}=net.render()
  if(gap<.00032)throw Error('Plant line collision '+which+' '+(gap*1e3).toFixed(2))
}
