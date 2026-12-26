import {CatmullRomCurve3} from 'three'
import type {Room} from '../../src/station/layout'
import {questOffset,cutDepth,dogPivot} from '../../src/station/quest'
import {Build, Random, TAU, Y, Z, V, outline, palette as p, type XYZ} from './mesh'
import {label,tile} from './atlas'
import {handle,bolts} from './equipment'
import {duct,bag} from './textiles'
import {led,metal as m} from './fittings/mechanical'
import {dot,rivet as screw} from './fittings/fasteners'
import {legend,stock,warning} from './fittings/markings'
import {line} from './fittings/lines'
import {annulus,turned} from './fittings/rings'
import {pad} from './fittings/restraints'
import {hanging,hook,reel,strap,tether,toolCaddy,umbilicalHead} from './fittings/eva-tools'

// The inboard bulkhead has a square hatch with large blended corners.
// All three rings (equipment lock, vestibule and crew lock) share the profile.
export function seal(size:number,z:number,segments:number):XYZ[]{
  return outline(1,1,z,1,segments).map(([x,y])=>{
    const m=size/(Math.abs(x)**5.8+Math.abs(y)**5.8)**(1/5.8)
    return [m*x,m*y,z]
  })
}
const hose=0xa44328, rail=0xcfa536, enamel=0xd5d5d1
export function ventilation(b:Build){
  duct(b,[[.427,1.14,.307],[.489,.98,.529],[.532,.642,.772],[.589,.31,.951],
    [.557,-.053,1.022],[.456,-.301,1.184],[.388,-.362,1.407],[.389,-.363,1.775]],.066,hose,.0205)
  b.face([.427,1.138,.318],Y.clone().negate(),Z,()=>{
    b.disc([0,0,.013],.108,.042,p.silver)
    b.hoop([0,0,.04],.083,.014,p.bolt)
  })
  // A strap around the sleeve hangs it from an arm on the bulkhead.
  b.face([.588,.3,.955],V([-.03,-.36,.075]).normalize(),Z,()=>{
    b.strip(outline(.071,.071,-.014,1,24),outline(.071,.071,.014,1,24),p.dark,'soft')
    b.box([0,.076,0],[.034,.012,.034],p.alum,'metal',.002)
  })
  b.cable([[.592,.303,1.03],[.6,.304,1.09],[.72,.268,1.25],[.87,.21,1.33],[.9,.2,1.392]],.011,p.alum,'metal',20,12)
  b.face([.9,.2,1.398],Z.clone().negate(),Y,()=>{
    b.box([0,0,.004],[.07,.07,.01],p.silver,'metal',.003)
    b.fitting('Duct arm foot',[0,0,.009],.07,.07,()=>b.detail(()=>{for(const x of [-1,1])for(const y of [-1,1])screw(b,x*.024,y*.024,0,.005)}))
  })
}
function gauge(b:Build,x:number,y:number,z:number,r:number){
  b.at([x,y,z],()=>{
    b.disc([0,0,.007],r*1.095,.028,p.black,'metal',36)
    b.disc([0,0,.019],r,.012,0xe9e6d8,'paint',36)
    for(let i=0;i<=24;i++){
      const a=(.618-i/19)*Math.PI
      b.at([0,0,.027],()=>{
        b.box([0,r*.768,0],[.0017,r*(i%4===0?.286:.145),.0015],i>21?p.red:p.dark)
      },[0,0,a])
    }
    b.rod([0,0,.03],[r*.317,r*.69,.03],.0019,p.black)
    b.disc([0,0,.031],r*.088,.004,p.bolt)
    b.decal([0,-r*.31,.028],.88*r,r*.246,label('PSID','#eae6db','#212425',64,20))
  })
}
function placard(b:Build,x:number,y:number,z:number,heading:string){
  b.at([x,y,z],()=>{
    b.box([0,0,0],[.157,.133,.004],0xf0ece5)
    for(const s of [-1,1]){
      for(let i=-6;i<=6;i++){
        b.at([.011*i,.061*s,.002],()=>b.box([0,0,0],[.005,.012,.002],p.red),[0,0,.566])
        if(i>=-5&&i<=5)b.at([.073*s,i*.011,.002],()=>b.box([0,0,0],[.012,.005,.002],p.red),[0,0,.566])
      }
    }
    // Read from a hand's breadth away, so the steps are set in full.
    b.decal([0,-.001,.0026],.124,.098,tile('Lock placard '+heading,186,147,c=>{
      c.scale(.75,.75)
      c.fillStyle='#f0ece5';c.fillRect(0,0,248,196)
      c.textAlign='center';c.fillStyle='#97271a';c.font='bold 31px Helvetica, sans-serif';c.fillText(heading,124,32,236)
      c.fillRect(12,42,224,2.5)
      c.textAlign='left';c.fillStyle='#1f2226';c.font='bold 16px Helvetica, sans-serif'
      const steps:Record<string,string[]>={
        'CAUTION':['HATCH OPENS INWARD','VERIFY  dP  <  0.5 PSID','KEEP SEAL AREA CLEAR','NO STEP ON RIBS','DO NOT BLOCK VALVE'],
        'EVA HATCH':['1   dP GAUGE  -  ZERO','2   VALVE  -  OPEN','3   HANDLE  -  UNLATCH','4   PULL HATCH INBOARD','5   STOW ON HOOK'],
        'CREW LOCK':['1   INSPECT SEAL','2   CLOSE HATCH','3   WHEEL  -  LATCH','4   dP VALVE  -  CLOSED','5   REPORT  TO  MCC'],
      }
      for(const [i,line] of steps[heading].entries())c.fillText(line,14,68+i*26,222)
    }))
  },[0,0,.123])
}
function endcap(b:Build,r:number){
  const ring=(d:number,z:number)=>outline(d,d,z,1,96)
  b.strip(ring(r,0),ring(.801,.007),0xabb0b3)
  b.strip(ring(.801,.007),ring(.672,.067),enamel)
  b.strip(ring(.672,.067),ring(.628,.076),0x9c9d98)
  b.disc([0,0,.022],.63,.123,0xb5b5ac,'metal',72)
  b.hoop([0,0,.103],.598,.025,0xbebfb6,'metal',72)
  b.disc([0,0,.104],.147,.048,0xc1c0b6,'metal',56)
  b.disc([0,0,.129],.121,.01,0x959591,'metal',56)
  b.disc([0,0,.132],.106,.009,0xb9b9ae,'metal',56)
  for(let i=0;i<12;i++)b.at([0,0,0],()=>{
    b.box([.36,0,.104],[.46,.028,.056],0xc4c1b4,'metal',.006)
    for(const s of [-1,1]){
      b.box([.571,.027*s,.1],[.058,.056,.041],0xc2c2b4,'metal',.011)
      b.disc([.573,.035*s,.125],.007,.014,0x74776e,'metal',6)
      b.disc([.593,.092*s,.13],.009,.008,0x86877e,'metal',8)
    }
    if(i%3===0){
      b.box([.665,0,.081],[.145,.047,.057],p.gray,'metal')
      b.disc([.664,0,.114],.013,.008,p.bolt,'metal',6)
    }
  },[0,0,i*TAU/12])
  placard(b,.38,.103,.089,'CAUTION')
  gauge(b,-.201,.209,.106,.053)
  b.disc([.078,.306,.122],.052,.085,p.dark)
  b.disc([.078,.306,.176],.045,.034,p.silver)
  b.disc([.078,.306,.193],.033,.013,p.black)
  handle(b,-.01,.191,.128,.178,rail,false,.018)
  b.box([0,.595,.145],[.809,.129,.107],p.rubber,'soft',.022)
  for(let i=-2;i<=2;i++)b.box([i*.156,.594,.203],[.022,.132,.014],p.cream,'soft')
  for(const s of [-1,1])b.rod([s*.405,.563,.166],[s*.701,.37,.011],.021,p.silver)
}
function consolePanel(b:Build){
  b.box([0,0,0],[.871,.263,.212],0xd7dbd9,'paint',.013)
  b.box([0,.003,.111],[.403,.232,.008],0xbcbfbc,'metal')
  b.box([0,.003,.118],[.395,.226,.009],0xe4e5df)
  b.disc([0,.02,.143],.069,.041,p.alum,'metal',36)
  b.disc([0,.02,.173],.057,.039,0x005b96,'metal',36)
  for(let i=0;i<6;i++)b.at([0,.02,.178],()=>{
    b.box([.046,0,0],[.062,.042,.027],0x076da4,'metal',.008)
  },[0,0,i*TAU/6])
  b.disc([0,.02,.192],.029,.012,0x2588bc)
  b.decal([0,-.084,.126],.139,.024,label('DEPRESS','#f6f4e6','#363937',112,24))
  gauge(b,.139,.036,.127,.046)
  for(const s of [-1,1]){
    b.box([s*.31,0,.123],[.197,.149,.034],p.white,'paint',.011)
    b.at([s*.31,0,.142],()=>bolts(b,.083,.059,0))
    b.box([s*.306,0,.156],[.114,.056,.028],p.alum,'metal',.008)
    b.rod([s*.322,-.056,.161],[s*.322,.056,.161],.014,p.bolt)
    b.rod([s*.335,0,.183],[s*.384,.027,.208],.011,p.silver)
    for(let j=0;j<4;j++){
      const x=-.171+(j%2)*.063,y=-.042+Math.floor(j/2)*.108
      if(s<0){
        b.disc([x,y,.13],.021,.028,p.bolt)
        b.rod([x,y,.14],[x,y+.008,.175],.006,p.alum)
      }
      b.disc([s*.225+.056*j*s,.102,.116],.006,.023,p.bolt,'metal',6)
    }
    b.decal([s*.27,-.099,.111],.1,.024,label(s<0?'EMU   1':'EMU   2','#ece9dd','#212629',104,20))
    // Seats for the two suit umbilicals.
    turned(b,[s*.386,0,.106],[[.046,0],[.046,.012],[.04,.02],[.034,.02],[.034,.004],[0,.004],[0,0]],p.alum,'metal',26)
  }
  b.fitting('Umbilical interface',[0,0,.12],.87,.26,()=>b.detail(()=>{
    legend(b,[0,.1,.0032],.3,.017,'UMBILICAL  INTERFACE  ASSEMBLY','blue')
    for(let j=0;j<4;j++){
      const x=-.171+(j%2)*.063,y=-.042+Math.floor(j/2)*.108
      legend(b,[x,y-.031,.0031],.036,.0095,['O2','N2','H2O','VENT'][j],'foil')
      annulus(b,[x,y,.0055],.024,.0215,.004,m.nickel,'metal',18)
    }
    legend(b,[.139,-.022,.0031],.06,.0095,'PUMP  dP','foil')
    for(const s of [-1,1]){
      for(let k=0;k<3;k++){
        led(b,s*(.246+k*.02),.052,-.0025,true,[0x63c96f,0x63c96f,0xe0a63c][k],.0035)
        legend(b,[s*(.246+k*.02),.0405,-.0022],.0165,.006,['PWR','O2','BATT'][k],'foil')
      }
      for(let k=0;k<8;k++){
        const a=k*TAU/8
        screw(b,s*.386+.052*Math.cos(a),.052*Math.sin(a),-.014,.0036)
      }
      legend(b,[s*.386,-.072,-.0135],.06,.01,'SCU','foil')
      warning(b,[s*.386,.093,-.0135],.06,'power')
      for(const t of [-1,1])for(let k=0;k<5;k++)screw(b,s*(.03+k*.09),t*.124,-.014,.0036)
    }
    stock(b,[-.07,-.1,.0031],.044,9)
  }))
}

// Forty-inch opening with one edge shortened to give a 36-inch span.
const dRing=(d:number,z:number):XYZ[]=>outline(d,d,z,1,112).map(([x,y])=>[x,Math.max(y,-d+cutDepth),z])

// Fixed coaming on the cabin side of the pressure shell.
function hatchCover(b:Build,r:number,L:number){
  const side=r*Math.sin(Math.PI/3)
  const outer:XYZ[]=outline(side,L,0,0,112).map(([x,y])=>[x,y+questOffset,r-Math.sqrt(r*r-x*x)])
  const collar=dRing(.633,.268)
  b.lining(Array.from({length:13},(_,i)=>outer.map((p,j):XYZ=>{
    const t=i/12
    return [p[0]+(collar[j][0]-p[0])*t,p[1]+(collar[j][1]-p[1])*t,p[2]+(collar[j][2]-p[2])*t]
  })),enamel,'paint')
  b.strip(dRing(.633,.268),dRing(.603,.203),0xbcbdb8)
  b.strip(dRing(.603,.203),dRing(.575,.211),0xbebfbf,'metal')
  b.strip(dRing(.575,.211),dRing(.557,.198),0x515659,'rubber')
  b.strip(dRing(.557,.198),dRing(.534,.213),0xadaea4,'metal')
  b.strip(dRing(.534,.213),dRing(.508,.184),0x44494b,'rubber')
  b.strip(dRing(.508,.184),dRing(.506,.202),p.alum,'metal')
  for(const [x,y,z] of dRing(.588,.214).filter((_,i)=>i%2===0))b.disc([x,y,z],.0075,.009,p.bolt,'metal',8)
  for(const s of [-1,1]){
    b.at([s*.485,.361,.281],()=>handle(b,0,0,0,.298,rail,true,.017),[0,0,s*.63])
    b.box([s*.238,-.412,.261],[.149,.07,.061],p.alum,'metal',.006)
    b.rod([s*.173,-.429,.281],[s*.319,-.429,.281],.02,p.bolt)
  }
  b.at([0,-.663,.244],()=>consolePanel(b))
}

// The complete pressure leaf, including its mechanism, moves inward.
export function pressureDoor(b:Build,room:Room){
  b.face([0,-room.radius,questOffset],Y,Z.clone().negate(),()=>leaf(b))
}
function leaf(b:Build){
  b.strip(dRing(.506,.202),dRing(.473,.203),0xb3b5af,'metal')
  b.strip(dRing(.473,.203),dRing(.448,.178),0xc2c5bd)
  b.strip(dRing(.448,.178),outline(.09,.09,.17,1,112),0xc3c6bf)
  b.strip(dRing(.505,.202),dRing(.505,.128),p.gray,'metal')
  b.strip(dRing(.505,.128),dRing(.478,.121),0x7c7870,'rubber')
  b.strip(dRing(.478,.121),dRing(.462,.129),p.alum,'metal')
  b.strip(dRing(.462,.129),outline(.001,.001,.135,1,112),0xc0bfba)
  for(const [i,[x,y]] of dRing(.474,.12).entries())if(i%4===0)b.disc([x,y,.122],.009,.008,p.bolt,'metal',6)
  b.disc([0,0,.201],.115,.08,p.alum,'metal',48)
  b.disc([0,0,.247],.087,.019,0x5f686b,'metal',48)
  b.disc([0,0,.261],.067,.015,p.alum,'metal',48)
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.086
    const n=a>4&&a<5?.405:.464
    b.at([0,0,0],()=>{
      b.box([n,0,.216],[.107,.069,.058],p.gray,'metal',.012)
      b.box([n-.013,0,.25],[.067,.052,.031],p.alum,'metal',.005)
      b.disc([n-.016,0,.268],.012,.009,p.bolt,'metal',6)
      b.rod([.099,0,.202],[n-.009,0,.233],.009,p.silver)
      b.rod([.111,0,.202],[.231,0,.214],.015,p.gray)
      b.box([n-.101,0,.213],[.038,.048,.047],0xa7a9a3,'metal',.006)
    },[0,0,a])
  }
  placard(b,-.262,.107,.19,'EVA HATCH')
  gauge(b,.24,-.138,.195,.059)
  b.disc([-.236,-.169,.212],.053,.065,p.silver)
  b.disc([-.236,-.169,.242],.035,.027,p.black)
  b.box([-.236,-.169,.262],[.099,.024,.012],p.red,'metal',.005)
  b.box([0,-.346,.224],[.465,.081,.054],0xc7cac8,'metal',.013)
  b.decal([0,-.345,.252],.357,.053,label('EVA   /   HATCH','#212528','#f2f3ee',256,38))
  b.decal([.236,.246,.199],.125,.029,label('LATCH','#287853','#f6f6f1',113,28))
  b.decal([-.236,.246,.199],.139,.029,label('UNLATCH','#962f22','#f6f6f1',131,28))
  for(const s of [-1,1])b.box([s*.224,.214,.197],[.025,.012,.008],s>0?0x247259:p.red)
  handle(b,0,.392,.189,.35,p.alum)
  for(const s of [-1,1]){
    b.box([s*.237,-.387,.202],[.062,.059,.076],p.silver,'metal',.008)
    b.rod([s*.192,-.419,.205],[s*.283,-.419,.205],.016,p.gray,'metal')
  }
}

function umbilical(b:Build,side:number,points:XYZ[]){
  const curve=new CatmullRomCurve3(points.map(V))
  const n=126,span=curve.getLength(),frame=curve.computeFrenetFrames(n,false)
  const rows:XYZ[][]=[]
  for(let i=0;i<=n;i++){
    const row:XYZ[]=[],center=curve.getPointAt(i/n)
    const rad=.031*(1+.04*Math.sin(i*span*1.781))
    for(let k=0;k<24;k++){
      const a=k*TAU/24
      row.push(center.clone().addScaledVector(frame.normals[i],rad*Math.cos(a)).addScaledVector(frame.binormals[i],rad*Math.sin(a)).toArray())
    }
    rows.push(row)
    if(i>6&&i<n-4&&i%17===1){
      const v=frame.tangents[i]
      b.rod(center.clone().addScaledVector(v,.021).toArray(),center.clone().addScaledVector(v,-.021).toArray(),.034,0xbda675,'soft',16)
      const mount=center.clone().setZ(0).normalize().multiplyScalar(.849).setZ(center.z)
      b.rod(mount.toArray(),center.toArray(),.009,p.silver)
      // The free end of the hook-and-loop cuff stands away from the hose.
      const outward=center.clone().setZ(0).normalize(),across=v.clone().cross(outward).normalize()
      b.fitting('Hose cuff',[0,0,0],.08,.08,()=>b.detail(()=>{
        const tail=[0,1,2,3].map(k=>center.clone().addScaledVector(across,.02+.021*k).addScaledVector(outward,-.031+.012*k+.004*Math.sin(i+k)).toArray())
        strap(b,tail,.038,0xc9b184,outward.toArray())
        b.rod(center.clone().addScaledVector(v,.0225).toArray(),center.clone().addScaledVector(v,-.0225).toArray(),.0325,0x9d8a5e,'soft',16)
        const foot=V([mount.x,mount.y,mount.z])
        b.face(foot.toArray(),outward.clone().negate(),Z,()=>{b.box([0,0,.003],[.03,.05,.006],p.alum,'metal',.002);for(const s of [-1,1])screw(b,0,s*.018,.006,.004)})
      }))
    }
  }
  b.loft(rows,(_,j)=>side===1&&[1,3,13,15].includes(j)?0xa7332b:0xe7e6df)
  for(const i of [0,n]){
    const d=frame.tangents[i],c=curve.getPointAt(i/n)
    b.rod(c.clone().addScaledVector(d,.037).toArray(),c.clone().addScaledVector(d,-.033).toArray(),.038,p.alum,'metal',20)
    b.rod(c.clone().addScaledVector(d,.012).toArray(),c.clone().addScaledVector(d,-.012).toArray(),.042,p.bolt,'metal',20)
  }
}

export function crewLock(b:Build,room:Room,rng:Random){
  const L=room.length/2,r=room.radius,rad=room.openings[0].connection.radius
  const a=outline(r,r,-L,1,96)
  // Split the curved skin at the tangent of the EVA hatch surround.
  for(let i=0;i<96;i++){
    if(i>=56&&i<88)continue
    if(i%12===0){
      const [x,y]=a[i]
      b.rod([x*.998,y*.998,-L],[x*.998,y*.998,L],.002,0x969992)
    }
  }
  b.lining(Array.from({length:17},(_,k)=>Array.from({length:65},(_,i):XYZ=>{
    const [x,y]=a[(88+i)%96]
    return [x,y,L*(1-k/8)]
  })),enamel,'paint',{open:true})
  b.face([0,0,-L],Z,Y,()=>{
    b.strip(outline(r,r,0,1,96),outline(.78,.78,.018,1,96),p.silver,'metal')
    b.strip(outline(.78,.78,.018,1,96),seal(rad+.06,.017,96),enamel)
    b.strip(seal(rad+.06,.017,96),seal(rad+.041,.026,96),p.silver,'metal')
    b.strip(seal(rad+.041,.026,96),seal(rad+.017,.026,96),p.rubber,'rubber')
    b.strip(seal(rad+.017,.026,96),seal(rad,0,96),p.alum,'metal')
    for(const [x,y,z] of outline(.796,.796,.021,1,64))b.disc([x,y,z],.008,.009,p.bolt,'metal',6)
    for(const d of [-1,1])handle(b,d*.663,0,.02,.371,p.gray,true)
    b.decal([0,.665,.021],.411,.062,label('EQUIPMENT LOCK','#1c394b','#f6f1e8',257,39))
  })
  b.face([0,0,L],Z.clone().negate(),Y,()=>endcap(b,r))
  b.face([0,-r,questOffset],Y,Z.clone().negate(),()=>hatchCover(b,r,L))
  duct(b,[[.389,-.363,-L],[.457,-.378,-.779],[.569,-.398,-.58],[.632,-.415,-.405]],.066,hose,.0205)
  b.face([.632,-.415,-.405],V([.55,-.23,.81]).normalize(),Y,()=>{
    turned(b,[0,0,0],[[.081,-.02],[.081,.07],[.09,.082],[.09,.094],[.082,.098],[.074,.094],[.074,.03],[0,.03],[0,-.02]],p.gray,'metal',36)
    b.fitting('Duct diffuser',[0,0,.09],.18,.18,()=>b.detail(()=>{
      for(let i=-3;i<=3;i++){const k=Math.sqrt(1-(i/4)**2)*.076;b.rod([i*.019,-k,-.004],[i*.019,k,-.004],.0016,m.silver,'metal',5);b.rod([-k,i*.019,-.007],[k,i*.019,-.007],.0016,m.silver,'metal',5)}
      for(let i=0;i<8;i++)b.disc([.0865*Math.cos(i*TAU/8),.0865*Math.sin(i*TAU/8),.006],.004,.004,m.nickel,'metal',7)
    }))
  })
  umbilical(b,1,[[.742,-.19,-.79],[.747,-.17,-.68],[.757,-.02,-.53],[.742,.17,-.445],[.644,.371,-.404],[.471,.549,-.171],
    [.508,.496,.23],[.717,.135,.358],[.757,-.09,.405],[.735,-.235,.44],[.6,-.35,.47],[.46,-.365,.478],[.389,-.4,.466],[.386,-.468,.464]])
  umbilical(b,-1,[[-.742,-.19,-.79],[-.747,-.17,-.7],[-.757,-.02,-.6],[-.609,.414,-.526],
    [-.312,.666,-.394],[-.203,.711,.031],[-.434,.568,.389],[-.717,.184,.404],[-.757,-.09,.42],[-.735,-.235,.445],[-.6,-.35,.47],[-.46,-.365,.478],[-.389,-.4,.466],[-.386,-.468,.464]])
  for(const s of [-1,1])b.face([s*.742,-.19,-L],Z,Y,()=>umbilicalHead(b,[0,0,.022],s,s>0?2:1))
  walls(b,r,L)
  for(const s of [-1,1]){
    b.rod([s*.679,-.17,-.54],[s*.679,-.17,.63],.017,rail,'metal',18)
    for(const z of [-.544,.63]){
      b.rod([s*.681,-.17,z],[s*.833,-.17,z],.017,p.alum)
      b.rod([s*.679,-.17,z-.032],[s*.679,-.17,z+.032],.022,p.silver)
    }
    b.face([s*.571,.619,.06],V([-s*.68,-.73,0]),Z,()=>{
      b.box([0,0,.023],[.097,.57,.052],p.alum,'metal',.018)
      b.box([0,0,.057],[.064,.49,.024],0xf2f5ff,'lamp',.011)
      b.diffuser([0,0,.071],.055,.475,1.092,[.951,.975,1])
    })
    for(let i=0;i<8;i++){
      const z=i*.191-.657
      if(s>0&&Math.abs(z+.1)<.34||s<0&&Math.abs(z+.02)<.25)continue
      b.face([s*.809,.223,z],V([-s*.96,-.26,0]),Z,()=>{
        b.box([0,0,0],[.046,.052,.026],p.alum,'metal',.003)
        b.hoop([0,0,.014],.013,.003,p.gold,'metal',12)
      })
    }
    b.face([s*.171,.812,-.01],V([-s*.2,-.98,0]).normalize(),Z,()=>{
      b.box([0,0,0],[.034,1.44,.024],0x2f3338,'anodized',.003)
      b.fitting('Overhead rail',[0,0,.012],.04,1.44,()=>b.detail(()=>{
        for(const s of [-1,1])b.box([s*.0135,0,.0015],[.004,1.43,.003],0x565b60,'anodized')
        for(let i=-27;i<=27;i++)dot(b,0,i*.0254,.0008,.0085,0x0d0f11)
        for(let i=-3;i<=3;i++)screw(b,0,i*.2032+.0127,0,.0042)
      }))
    })
  }
  const canvas={cloth:0xe8e4d8,edge:0xcfc5a8,web:0xb9a67d,tape:0xd9d2bd}
  b.face([-.807,.164,-.019],V([.98,-.205,0]),Y,()=>{
    bag(b,rng,[0,0,.008],.433,.43,.176,.069,{kind:'transfer',...canvas})
    handle(b,0,-.248,.023,.372,p.silver)
  })
  b.face([.029,.841,.11],Y.clone().negate(),Z,()=>{
    bag(b,rng,[0,0,.01],.261,.386,.165,-.048,{kind:'flap',...canvas})
  })
}

// Smaller hardware carried on the curved wall of the lock.
function walls(b:Build,r:number,L:number){
  b.face([.806,.13,-.1],V([-.986,-.165,0]).normalize(),Y,()=>toolCaddy(b,.5,.37,8))
  const on=(a:number,z:number,draw:()=>void,lift=.004)=>
    b.face([(r-lift)*Math.cos(a),(r-lift)*Math.sin(a),z],V([-Math.cos(a),-Math.sin(a),0]),Z,draw)
  // Reels and spare hooks are kept on the handrails, ready to clip on.
  for(const s of [-1,1]){
    b.face([s*.655,-.17,s>0?.36:.26],V([-s,.2,0]).normalize(),Y,()=>b.fitting('Tether reel',[0,-.085,.008],.1,.3,()=>b.detail(()=>reel(b,[0,-.02,0],s*.1,s+4))))
    b.face([s*.655,-.17,s>0?.26:-.36],V([-s,.2,0]).normalize(),Y,()=>b.fitting('Tether hooks',[0,-.02,.006],.1,.2,()=>b.detail(()=>{
      hook(b,[0,0,0],.1);hook(b,[.055,.002,0],-.12,.9)
      hanging(b,[[0,-.047,.001],[.004,-.09,.009],[.018,-.133,.014],[.036,-.134,.004],[.052,-.09,-.004],[.055,-.042,-.001]],.02,0xb9a67d)
    })))
  }
  tether(b,[[-.17,.79,-.56],[-.22,.72,-.55],[-.3,.62,-.57],[-.42,.52,-.6],[-.52,.46,-.61],[-.6,.4,-.64]],[.6,-.8,0])
  tether(b,[[.17,.79,.42],[.2,.7,.44],[.29,.6,.47],[.42,.54,.5],[.5,.5,.52]],[-.6,-.8,0])
  for(const s of [-1,1]){
    // Power leads run beside each lamp to a junction box by the end cone.
    b.fitting('Lamp lead',[0,0,0],1,.3,()=>{
      const a=s>0?.94:Math.PI-.94
      const at=(t:number,z:number,d=.012):XYZ=>[(r-d)*Math.cos(t),(r-d)*Math.sin(t),z]
      line(b,[at(a-s*.1,.32),at(a-s*.13,.4),at(a-s*.24,.47),at(a-s*.27,.62),at(a-s*.22,.72)],.0062,{color:0x33373b,ties:[.2,.5,.8]})
      on(a-s*.2,.755,()=>{
        b.box([0,0,.018],[.085,.07,.036],0xc9cbc7,'metal',.006)
        b.detail(()=>{for(const x of [-1,1])for(const y of [-1,1])screw(b,x*.034,y*.026,.036,.0038);legend(b,[0,0,.0366],.05,.013,'LTG  '+(s>0?'A':'B'),'foil')})
      })
    })
    b.fitting('Wall markings',[0,0,0],1,1,()=>b.detail(()=>{
      const place=(a:number,z:number,turn:number,draw:()=>void)=>on(s>0?a:Math.PI-a,z,()=>b.at([0,0,0],draw,[0,0,turn+(s>0?0:0)]))
      place(-.36,.12,0,()=>{b.box([0,0,0],[.078,.064,.0016],0xf3f0e6);legend(b,[0,.012,.0012],.068,.017,'EVA  PORT','red');legend(b,[0,-.012,.0012],.068,.014,'NO  HAND  HOLD')})
      for(const [a,z] of [[.02,.66],[.02,.73],[-.33,-.03],[.86,-.62],[.86,-.7],[1.2,.55]])place(a,z,0,()=>pad(b,[0,0,0],.036,.036,0xd8cba9))
      place(.45,.68,0,()=>stock(b,[0,0,.001],.075,s+14))
    }))
  }
  // Rivet rows along the frames of the barrel.
  b.fitting('Barrel rivets',[0,0,0],1.7,1.7,()=>b.detail(()=>{
    for(const z of [-.83,.83])for(let i=0;i<46;i++){
      const a=-.62+i*(Math.PI+1.24)/45
      on(a,z*L/.875,()=>b.disc([0,0,0],.0042,.003,0xc3c6c3,'metal',7),.003)
    }
  }))
}

export function doggingHandle(b:Build){
  b.face(dogPivot.toArray(),Y,Z.clone().negate(),()=>{
    b.at([0,0,0],()=>{
      b.box([.118,0,0],[.282,.047,.025],p.silver,'metal',.009)
      b.disc([0,0,.022],.031,.022,p.bolt,'metal',8)
      b.box([.237,0,.008],[.126,.053,.046],p.black,'rubber',.012)
      b.box([.298,0,.009],[.009,.049,.043],p.red)
      for(let i=0;i<10;i++)b.box([.189+.01*i,0,.029],[.003,.041,.003],0x444440,'rubber')
    },[0,0,.761])
  })
}

export function inboardHatch(b:Build,room:Room){
  const R=room.openings[0].connection.radius
  b.face([0,0,-room.length/2-.007],Z,Y,()=>{
    const edge=[[R+.021,0,0x626664],[R-.002,0,p.black],[R-.011,.016,p.silver],
      [R-.041,.029,p.silver],[R-.065,.024,0xb7b6ad],[R-.076,-.003,p.white],
      [R-.111,-.006,enamel],[.081,-.006,0xc4c5c4],[.036,.013,p.silver]]
    for(let i=1;i<edge.length;i++){
      const [a,z]=edge[i-1],[r,t,color]=edge[i]
      b.strip(seal(a,z,96),seal(r,t,96),color)
    }
    b.disc([0,0,.018],.132,.059,p.silver)
    b.disc([0,0,.049],.091,.032,p.cream)
    b.hoop([0,0,.081],.175,.016,rail,'metal',40)
    for(let i=0;i<4;i++)b.at([0,0,0],()=>{
      b.rod([.163,0,.081],[.055,0,.067],.014,p.alum)
      for(const s of [-1,1]){
        b.box([.463,.191*s,.033],[.085,.054,.057],p.gray,'metal',.008)
        b.rod([.096,.041*s,.017],[.428,.191*s,.031],.012,0x9b9b97)
      }
    },[0,0,i*Math.PI*.5])
    b.decal([0,.326,-.002],.232,.056,label('HATCH  •  A/L','#262829','#e8e8df',212,49))
    placard(b,-.238,-.329,.006,'CREW LOCK')
    handle(b,.299,.015,.002,.173,p.silver,true)
    gauge(b,.247,-.263,.004,.061)
  })
}

