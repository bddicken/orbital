import {Build,TAU,Y,Z,type XYZ} from '../interior/mesh'
import {baseFrame,wristFrame,footFrame} from '../../src/station/canadarm'
import {badge,black,blanket,bronze,cloth,cover,film,hem,ink,ring,ti,wrinkle} from './arm-fabric'
import {label} from './graphics'

const railGold=0xcc8a31,aperture=0xc3a45c,lining=0x542b24
const origin:XYZ=[0,0,0]

function latch(b:Build){
  // The four recesses at the front are fabric shrouds with open ends.
  // Axial ribs, rather than a cap across the opening, expose the latches.
  const half=[[.092,.184],[.102,.229],[.105,.272],[.091,.301],[.061,.323],[.06,.334],[.05,.353]]
  const points=[...half,...half.toReversed().map(([x,y])=>[-x,y])]
  const cut=(z:number,size:number,k:number,q=0)=>points.map(([x,y],i):XYZ=>[
    x*(1-.08*q)+Math.sin(i*.84+z*23)*.003*k,
    y+(1-size)*.029+Math.cos(i*.71-z*29)*.004*k-q*Math.max(0,(y-.19)*.042),z,
  ])
  const skirt=[[.475,0,1],[.62,.18,1],[.718,.52,1],[.792,.88,1],[.844,1,1],[.93,1,.5],[1.019,1,.37],[1.033,1,.25]]
  for(let k=1;k<skirt.length;k++){
    const [z,s,a]=skirt[k],[z0,s0,a0]=skirt[k-1]
    const start=cut(z0,s0,a0),end=cut(z,s,a)
    b.strip(start,end,k===6?cloth:cover,'soft')
    if(k>=3)b.strip(cut(z,s,a,1),cut(z0,s0,a0,1),lining,'metal')
    if(k===7)b.strip(end,cut(z,s,a,1),0xc6b7a3,'soft')
  }
  b.box([0,.339,1.008],[.094,.023,.053],0x702f24,'metal',.006)
  b.box([0,.235,.788],[.154,.111,.2],0x342421,'metal',.015)
  b.box([0,.228,.913],[.087,.115,.087],0x98633e,'metal',.006)
  b.box([0,.237,.964],[.081,.077,.026],0x9e7450,'metal')
  b.box([0,.262,.846],[.076,.041,.204],0x896346,'metal')
  for(const sign of [-1,1]){
    const x=.057*sign
    b.rod([x,.18,.962],[x,.277,.962],.014,0xa7a29a,'metal')
    for(const y of [.202,.261])b.rod([x,y,.962],[x,y+.019,.962],.019,0x66605b,'metal',6)
    b.box([x,.196,.939],[.03,.052,.057],0x776d60,'metal')
    b.box([x,.227,.853],[.027,.035,.183],black,'metal')
    b.disc([x,.196,.975],.008,.012,ti,'metal',6)
  }
}

function snare(b:Build){
  // Looking into this end one sees three pockets around the capture ring
  // and the three sides of a slack snare triangle in different planes.
  b.disc([0,0,.438],.175,.024,0x402824,'metal',48)
  b.disc([0,0,.461],.041,.03,ti,'metal')
  b.disc([0,0,.48],.019,.011,0x453831,'metal')
  film(b,[[.446,.177],[.66,.17],[.794,.171]],0x4b3023,'metal',56)
  film(b,[[.789,.168],[.813,.155],[.858,.155],[.861,.159],[.921,.16],[.926,.161],
    [.932,.153],[.945,.153],[.946,.16],[1.036,.162],[1.051,.184],[1.051,.193]],aperture,'metal',64)
  for(let j=0;j<3;j++){
    b.at(origin,()=>{
      b.box([0,.089,.452],[.025,.152,.019],bronze,'metal')
      b.rod([-.147,.076,.737],[.147,.076,.737],.0036,0xc3bfb9,'metal',8)
      b.box([.127,.091,.733],[.024,.025,.073],ti,'metal')
      b.disc([0,.155,.977],.031,.048,ink,'metal')
      b.disc([0,.16,1.004],.029,.019,aperture,'metal')
      for(const s of [-1,1]){
        b.rod([s*.024,.145,.953],[s*.024,.145,1.029],.006,0x6f5736,'metal')
        b.disc([s*.024,.145,1.026],.008,.011,black,'metal',6)
      }
    },[0,0,j*TAU/3+Math.PI])
  }
  film(b,[[.636,.181],[.795,.2],[1.044,.198],[1.05,.177],[1.051,.158],[1.044,.152],[1.021,.152]],0x746956,'metal',72)
  film(b,[[1.047,.159],[1.055,.162],[1.055,.19],[1.044,.194]],aperture,'metal',72)
  film(b,[[1.029,.199],[1.037,.208],[1.052,.207],[1.052,.193],[1.039,.19]],ti,'metal',72)
  for(let j=0;j<72;j++){
    const a=j*TAU/72
    b.at(ring(a,.202,1.052),()=>{
      b.box(origin,[.017,.009,.022],j%2?0x746956:0xb7b4a9,'metal')
      if(j%2===0)b.disc([-.017,0,.003],.0038,.006,0x574832,'metal',6)
    },[0,0,a])
  }
}

function barrel(b:Build,open:boolean){
  b.disc([0,0,.043],.201,.074,0x6c5e4e,'metal',32)
  b.disc([0,0,.047],.222,.018,black,'metal',32)
  b.disc([0,0,.061],.221,.013,ti,'metal',32)
  const rows=Array.from({length:9},(_,i)=>Array.from({length:33},(_,j)=>{
    const a=j*TAU/33,z=.068+i*.026
    return ring(a,.221+wrinkle(a,z,7)*2.3+.015*Math.sin(i*.416),z)
  }))
  b.loft(rows,0x927450,'metal')
  blanket(b,[[.185,.206],[.19,.254],[.204,.298],[.254,.345],[.319,.364],
    [.367,.369],[.445,.367],[.52,.355],[.567,.347],[.674,.304],
    [.721,.284],[.749,.268],[.771,.249],[.789,.202]],cover,12,44)
  for(let j=0;j<4;j++)b.at(origin,()=>{
    b.at(origin,()=>latch(b),[0,0,Math.PI*.25])
    b.at([0,.363,.342],()=>{
      b.box([0,0,.001],[.173,.034,.178],cloth,'soft',.01)
      b.box([0,.021,.001],[.139,.006,.142],0x41392f,'metal')
      for(let x=0;x<3;x++)for(let y=0;y<4;y++)
        b.box([x*.045-.045,.025,y*.034-.05],[.04,.004,.031],(x+y)%3?ti:0x928674,'metal')
    },[.205,0,0])
    b.box([0,.352,.519],[.167,.026,.162],0xe0dbce,'soft',.007)
    b.box([0,.368,.523],[.127,.01,.134],0x957a52,'metal')
    for(let k=-1;k<=1;k++)b.box([0,.375,.523+.044*k],[.122,.006,.042],0xb69765,'metal')
    for(const side of [-1,1]){
      b.cable([[side*.102,.318,.348],[side*.129,.362,.438],[side*.142,.308,.584],
        [side*.127,.247,.691],[side*.079,.198,.792]],.009,hem,'soft',9)
    }
    if(j%2===1)b.face([0,.29,.69],Y,Z,()=>{
      b.box(origin,[.126,.139,.03],hem,'soft',.008)
      b.decal([0,0,.016],.107,.117,badge)
    })
  },[0,0,j*TAU/4])
  if(open)snare(b)
  else {
    b.disc([0,0,.91],.202,.299,0x786444,'metal',32)
    b.disc([0,0,1.023],.212,.038,black,'metal',40)
    b.disc([0,0,1.053],.243,.027,ti,'metal',40)
  }
}

function handrail(b:Build,spans:number[][]){
  const a:XYZ=[0,.43,.45],c:XYZ=[0,.43,.958]
  b.rod(a,c,.0182,railGold,'metal',12)
  spans.push([...b.point(a).toArray(),...b.point(c).toArray()].map(x=>Math.round(x*1000)))
  for(const v of [a,c]){
    const z=v[2]
    b.box([0,.337,z],[.079,.042,.111],ti,'metal',.007)
    b.rod([0,.293,z],[0,.431,z],.025,railGold,'metal')
    b.box([0,.391,z],[.031,.108,.069],railGold,'metal',.013)
    b.disc([0,.43,z],.022,.071,railGold,'metal')
    b.rod([-.021,.397,z],[.021,.397,z],.014,ti,'metal')
  }
}

function camera(b:Build){
  b.box([0,.317,.596],[.18,.171,.372],cover,'soft',.028)
  b.box([0,.367,.636],[.163,.146,.248],cloth,'soft',.021)
  b.box([0,.36,.782],[.138,.124,.092],ti,'metal',.013)
  b.disc([0,.372,.827],.044,.043,0x6b6357,'metal')
  b.disc([0,.372,.854],.034,.016,0x1c242d,'visor')
  b.disc([0,.372,.866],.017,.012,0x2c273a,'visor')
  b.box([0,.258,.878],[.141,.129,.125],ink,'metal',.008)
  b.box([0,.261,.947],[.149,.132,.026],black,'metal',.005)
  b.box([0,.258,.963],[.097,.077,.01],0x53596d,'visor')
  for(const side of [-1,1]){
    b.box([side*.071,.262,.971],[.008,.127,.04],0x27221e,'metal')
    b.disc([side*.052,.312,.963],.006,.014,ti,'metal',6)
    b.cable([[side*.076,.285,.88],[side*.089,.307,.87],[side*.068,.326,.748]],.008,ti,'metal',8)
  }
  b.face([0,.428,.671],Y,Z,()=>{
    b.box(origin,[.136,.105,.031],hem,'soft',.009)
    b.decal([0,0,.016],.104,.042,label('L E E'))
  })
}

function restraint(b:Build){
  // Ball and spline above the worksite socket. The top plate turns
  // independently, a useful bearing when the crew member faces inboard.
  const cyc=(y:number,r:number,len:number,c:number,n=18)=>b.rod([0,y-len*.5,.779],[0,y+len*.5,.779],r,c,'metal',n)
  cyc(.336,.071,.213,0x876036)
  cyc(.362,.063,.054,0x5e5140,12)
  cyc(.406,.045,.069,ti)
  cyc(.453,.088,.06,0xab8054,16)
  cyc(.473,.092,.017,ink)
  cyc(.617,.037,.305,0x43434a)
  for(let j=0;j<8;j++){
    const y=.592+.029*j
    cyc(y,.038,.004,ti)
    b.box([0,y-.012,.815],[.008,.003,.012],ti,'metal')
    b.rod([-.044,y+.012,.779],[.044,y+.012,.779],.005,black,'metal')
  }
  b.box([0,.567,.772],[.089,.175,.084],0x8d7351,'metal',.007)
  b.box([.046,.571,.756],[.027,.218,.053],ti,'metal',.006)
  b.box([.06,.582,.754],[.019,.117,.033],0xae945d,'metal')
  b.decal([0,.569,.815],.081,.038,label('WIF'))
  cyc(.815,.052,.054,ti)
  cyc(.847,.09,.055,0xa97b4c)
  cyc(.874,.092,.017,0x544832)
}
 
// The adjustable boot plate sits above the fixed splined post.
export function footPlate(b:Build){
  b.local(wristFrame.clone().multiply(footFrame),()=>{
    b.rod([0,-.18,0],[0,-.054,0],.042,ti)
    for(let j=0;j<7;j++)b.rod([0,-.154+j*.011,0],[0,-.149+j*.011,0],.05,bronze)
    b.rod([-.078,-.068,0],[.078,-.068,0],.055,0x867357,'metal',20)
    b.rod([-.092,-.068,0],[.092,-.068,0],.038,0xb99e79,'metal',16)
    b.box([0,-.024,.009],[.435,.042,.151],0x8b714c,'metal',.009)
    for(const sign of [-1,1])b.at([sign*.126,0,0],()=>{
      b.box([0,-.017,-.017],[.197,.029,.306],0xb59c80,'metal',.009)
      b.box([0,0,.069],[.168,.015,.142],0x86745e,'metal',.004)
      b.box([0,.008,.014],[.139,.007,.184],0x625541,'metal')
      for(let j=-3;j<=3;j++)b.box([0,.013,.022*j],[.137,.007,.012],0x8f7d64,'metal')
      for(const s of [-1,1]){
        const x=s*.095
        b.box([x,.038,-.071],[.023,.123,.043],0x86704f,'metal',.004)
        b.rod([x,.082,-.071],[x,.11,-.075],.015,ti)
        b.rod([x-.016,.067,-.071],[x+.016,.067,-.071],.009,black,'metal',6)
        b.box([x,.026,.108],[.021,.083,.048],0x685238,'metal')
        b.disc([x,.056,.136],.012,.014,ti,'metal',6)
      }
      b.box([0,.124,-.076],[.214,.019,.048],0x91744f,'metal',.008)
      b.box([0,.042,.128],[.19,.049,.024],0xa38761,'metal',.008)
      const x=sign*.131
      b.box([x,.01,.011],[.057,.054,.163],0xa27c51,'metal',.01)
      b.rod([x,.013,-.092],[x,.013,-.065],.018,black,'metal')
      b.face([x,.039,.011],Y,Z,()=>b.at(origin,()=>{
        b.decal(origin,.129,.045,label(sign>0?'YAW':'ROLL','#bb976e'))
      },[0,0,sign*Math.PI/2]))
    },[0,-sign*.102,0])
    b.face([.065,-.061,-.104],Z.clone().negate(),Y,()=>{
      b.box(origin,[.119,.042,.022],bronze,'metal')
      b.decal([0,0,.012],.099,.037,label('APFR'))
    })
  })
}

export function effector(b:Build,open:boolean,spans:number[][]){
  b.local(open?wristFrame:baseFrame,()=>{
    barrel(b,open)
    b.at(origin,()=>handrail(b,spans),[0,0,Math.PI*.5])
    if(open)restraint(b)
    else b.at(origin,()=>handrail(b,spans),[0,0,-Math.PI*.5])
    b.at(origin,()=>camera(b),[0,0,Math.PI])
  })
}
