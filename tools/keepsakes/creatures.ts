import {BufferGeometry,Color,Float32BufferAttribute,Matrix4,SphereGeometry,TorusGeometry,Vector3} from 'three'
import {MeshSurfaceSampler} from 'three/addons/math/MeshSurfaceSampler.js'
import {Mesh} from 'three'
import sharp from 'sharp'
import {Build,Random,type XYZ} from '../interior/mesh'
import {blend,capsule,carve,chain,ellipsoid,mesh,mirrored,noise} from './solid'
import type {Part} from './export'

const still=new Matrix4()
const rgb=(hex:number):XYZ=>new Color(hex).toArray() as XYZ
const mix=(a:XYZ,b:XYZ,t:number):XYZ=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*Math.max(0,Math.min(1,t))) as XYZ

/** Strands of synthetic fur rooted on a mesh, combed down and back. */
function pelt(skin:BufferGeometry,count:number,length:[number,number],comb:(p:Vector3)=>Vector3,
  keep:(p:Vector3)=>number,seed:number){
  const sampler=new MeshSurfaceSampler(new Mesh(skin))
  const random=new Random(seed)
  sampler.setRandomGenerator(()=>random.f())
  sampler.build()
  const p=new Vector3(),n=new Vector3(),t=new Vector3(),side=new Vector3(),tip=new Vector3()
  const pos:number[]=[],norm:number[]=[],col:number[]=[],index:number[]=[]
  const root=rgb(0x070605),light=rgb(0x3a2f27),dark=rgb(0x15110f)
  for(let i=0;i<count;i++){
    sampler.sample(p,n)
    const share=keep(p)
    if(random.f()>share)continue
    const long=random.range(...length)*(.55+.45*share)
    t.copy(comb(p)).addScaledVector(n,-comb(p).dot(n)).normalize()
    t.multiplyScalar(.8).addScaledVector(n,random.range(.42,.85))
    t.x+=random.range(-.3,.3);t.y+=random.range(-.18,.18);t.z+=random.range(-.3,.3)
    t.normalize()
    side.crossVectors(t,n).normalize()
    const width=random.range(.0011,.0024)
    const shade=mix(dark,light,random.f()**2.2)
    const base=pos.length/3
    for(let k=0;k<3;k++){
      const f=k/2
      tip.copy(p).addScaledVector(t,long*f).addScaledVector(comb(p),long*f*f*.34).addScaledVector(n,-.002)
      const w=width*(1-f*.9)
      for(const s of k===2?[0]:[-1,1]){
        pos.push(tip.x+side.x*w*s,tip.y+side.y*w*s,tip.z+side.z*w*s)
        const m=n.clone().addScaledVector(side,s*.55).normalize()
        norm.push(m.x,m.y,m.z)
        col.push(...mix(root,shade,.18+f*.9))
      }
    }
    index.push(base,base+1,base+3,base,base+3,base+2,base+2,base+3,base+4)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(norm,3))
  g.setAttribute('color',new Float32BufferAttribute(col,3))
  g.setIndex(index)
  return g
}

// A rental-shop costume: rubber mask, rubber hands and a cheap fur body.
export function gorilla():Part[]{
  const body=new Build(true),wave=new Build(true),lean=new Build(true),legs=new Build(true)
  const skull=blend(.05,ellipsoid([0,.045,-.02],[.128,.15,.14]),ellipsoid([0,.15,-.045],[.052,.07,.1]),
    ellipsoid([0,-.075,-.01],[.118,.11,.115]))
  const torso=blend(.11,ellipsoid([0,-.44,-.05],[.235,.28,.165]),mirrored(ellipsoid([.2,-.265,-.03],[.125,.12,.12])),
    capsule([0,-.17,-.03],[0,-.28,-.05],.12))
  const arm=chain([[-.24,-.27,-.03],[-.37,-.43,.05],[-.3,-.41,.23]],[.1,.078,.056],.03)
  const raised=chain([[.24,-.26,-.03],[.41,-.33,.04],[.43,-.13,.13]],[.1,.078,.056],.03)
  const face=mirrored(blend(.018,ellipsoid([0,.012,.085],[.092,.098,.058]),ellipsoid([0,-.062,.118],[.072,.052,.052]),
    capsule([.012,.058,.137],[.064,.05,.112],.021,.017),ellipsoid([.022,-.022,.168],[.026,.018,.018]),
    ellipsoid([.052,-.03,.118],[.03,.027,.026])))
  const mouth=chain([[-.055,-.079,.14],[-.03,-.09,.165],[0,-.093,.172],[.03,-.09,.165],[.055,-.079,.14]],[.0028,.0035,.004,.0035,.0028],.002)
  const mask=carve(.008,face,mirrored(ellipsoid([.021,-.027,.186],[.0095,.0065,.013])),mirrored(ellipsoid([.037,.024,.141],[.0215,.014,.022])),mouth,
    mirrored(capsule([.047,-.02,.156],[.066,-.058,.146],.0022)),capsule([-.03,.083,.146],[.03,.083,.146],.0016),capsule([-.025,-.052,.171],[.025,-.052,.171],.0011))
  const ears=mirrored(carve(.006,ellipsoid([.137,.012,.01],[.016,.033,.024]),ellipsoid([.15,.012,.017],[.01,.022,.016])))
  const wrinkle=(x:number,y:number,z:number)=>.0011*noise(x*95,y*160,z*95)+.0006*noise(x*260,y*310,z*260)
  const fur=(field:ReturnType<typeof blend>,min:XYZ,max:XYZ)=>mesh(field,min,max,.0135,()=>rgb(0x0d0b0a))
  const comb=(p:Vector3)=>new Vector3(p.x*.9,-1,-.28).normalize()
  const crest=(p:Vector3)=>p.y>.06?new Vector3(p.x*1.5,-.32,-1).normalize():comb(p)
  const hidden=(p:Vector3)=>{
    // Leave the mask uncovered and let the hairline overlap its rim.
    const d=Math.hypot(p.x/.098,(p.y+.008)/.108)
    return p.z>.045&&d<1?0:1
  }
  const head=fur(skull,[-.17,-.22,-.2],[.17,.25,.16])
  body.piece(head,still,0xffffff,'fur')
  body.piece(pelt(head,5200,[.018,.034],crest,hidden,41),still,0xffffff,'fur')
  const trunk=fur(torso,[-.36,-.78,-.26],[.36,-.05,.18])
  body.piece(trunk,still,0xffffff,'fur')
  body.piece(pelt(trunk,10500,[.03,.056],comb,()=>1,42),still,0xffffff,'fur')
  const limb=fur(raised,[.1,-.46,-.16],[.54,-.03,.24])
  wave.piece(limb,still,0xffffff,'fur')
  wave.piece(pelt(limb,4300,[.03,.054],comb,()=>1,43),still,0xffffff,'fur')
  const low=fur(arm,[-.52,-.55,-.18],[-.1,-.12,.34])
  lean.piece(low,still,0xffffff,'fur')
  lean.piece(pelt(low,4300,[.03,.054],comb,()=>1,44),still,0xffffff,'fur')

  const rubber=(p:Vector3):XYZ=>{
    const lip=Math.exp(-(((p.y+.088)/.014)**2))*Math.max(0,1-Math.abs(p.x)/.06)
    const brow=Math.max(0,1-Math.hypot((Math.abs(p.x)-.037)/.03,(p.y-.024)/.02))
    const c=mix(rgb(0x3b332f),rgb(0x57463e),lip*.7+.25*(noise(p.x*60,p.y*60,p.z*60)*.5+.5))
    return mix(c,rgb(0x120f0e),brow)
  }
  const shell=mesh((x,y,z)=>mask(x,y,z)+wrinkle(x,y,z),[-.12,-.14,.03],[.12,.13,.21],.0033,rubber)
  body.piece(shell,still,0xffffff,'mask')
  body.piece(mesh(ears,[-.17,-.04,-.03],[.17,.06,.05],.004,()=>rgb(0x39302c)),still,0xffffff,'mask')
  for(const s of [-1,1]){
    body.sphere([s*.037,.022,.123],[.0165,.0165,.0165],0xd9cdb6,'gloss')
    body.sphere([s*.0355,.022,.1335],[.0082,.0082,.0068],0x5b2a0c,'gloss')
    body.sphere([s*.0352,.022,.1375],[.0042,.0042,.0036],0x050302,'gloss')
  }
  const hand=(out:Build,at:XYZ,tilt:XYZ,s:number)=>{
    const palm=ellipsoid([0,.045,0],[.045,.058,.024])
    const fingers=[-1.5,-.5,.5,1.5].map(i=>chain([[i*.0215,.083,0],[i*.027,.125,.006],[i*.029,.156,.02]],[.0145,.0138,.0125],.006))
    const thumb=chain([[-.036,.025,.004],[-.064,.052,.014],[-.069,.082,.024]],[.0165,.015,.0135],.008)
    const cuff=capsule([0,-.03,0],[0,.02,0],.039,.041)
    const glove=mesh((x,y,z)=>blend(.014,palm,thumb,cuff,...fingers)(x,y,z)+.0009*noise(x*140,y*140,z*140),
      [-.1,-.08,-.06],[.09,.19,.07],.0054,p=>mix(rgb(0x2a2421),rgb(0x4a3e38),p.z*18+.3))
    out.at(at,()=>out.piece(glove,new Matrix4().makeScale(s,1,1),0xffffff,'mask'),tilt)
  }
  const leg=blend(.05,...[-1,1].map(i=>chain([[i*.085,-.63,-.05],[i*.13,-.9,.06],[i*.12,-1.2,-.03]],[.125,.1,.07],.04)))
  const shins=fur(leg,[-.28,-1.3,-.22],[.28,-.48,.2])
  legs.piece(shins,still,0xffffff,'fur')
  legs.piece(pelt(shins,7200,[.03,.054],comb,()=>1,45),still,0xffffff,'fur')
  for(const i of [-1,1]){
    const foot=blend(.02,ellipsoid([i*.125,-1.275,.03],[.047,.032,.105]),...[-1.5,-.5,.5,1.5].map(k=>ellipsoid([i*.125+k*.021,-1.287,.135],[.0135,.0135,.024])),
      ellipsoid([i*.068,-1.283,.085],[.018,.017,.038]))
    legs.piece(mesh((x,y,z)=>foot(x,y,z)+.0009*noise(x*140,y*140,z*140),[i*.125-.09,-1.33,-.09],[i*.125+.09,-1.22,.18],.0056,p=>mix(rgb(0x2a2421),rgb(0x4a3e38),(p.y+1.29)*18)),
      still,0xffffff,'mask')
  }
  hand(wave,[.432,-.12,.135],[.12,0,-.12],-1)
  hand(lean,[-.302,-.41,.235],[1.55,.25,.3],1)
  return [{name:'body',build:body},{name:'lean',build:lean},{name:'legs',build:legs},{name:'wave',build:wave,pivot:[.25,-.27,-.03]}]
}

/** A soft toy with felt continents traced from the day map. */
export async function plush():Promise<Part[]>{
  const b=new Build(true)
  const {data,info}=await sharp('public/earth/day.webp').resize(512,256).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const land=(lon:number,lat:number)=>{
    const x=Math.min(info.width-1,Math.max(0,Math.floor((lon/360+.5)*info.width)))
    const y=Math.min(info.height-1,Math.max(0,Math.floor((.5-lat/180)*info.height)))
    let hits=0
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const k=3*(Math.min(info.height-1,Math.max(0,y+j))*info.width+(x+i+info.width)%info.width)
      const [r,g,b]=[data[k],data[k+1],data[k+2]]
      if(r+g>b*1.35||r>150)hits++
    }
    return hits/9
  }
  const g=new SphereGeometry(.085,144,84)
  const pos=g.getAttribute('position'),norm=g.getAttribute('normal')
  const colors:number[]=[]
  const p=new Vector3()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).normalize()
    // Turn the Atlantic toward the face.
    const lon=Math.atan2(p.x,p.z)*180/Math.PI-32,lat=Math.asin(p.y)*180/Math.PI
    const wrapped=((lon+540)%360)-180
    const on=Math.max(0,Math.min(1,(land(wrapped,lat)-.35)*4))
    const ice=Math.abs(lat)>74?1:0
    const nap=1+.12*noise(p.x*70,p.y*70,p.z*70)
    const tone=ice?rgb(0xe9ece9):mix(rgb(0x1e63ae),mix(rgb(0x3d8a45),rgb(0x6f9a4a),noise(p.x*4,p.y*4,p.z*4)),on)
    colors.push(...tone.map(v=>v*nap))
    const seam=Math.min(...[0,60,120,180,240,300].map(a=>Math.abs(((lon+32-a+540)%360)-180)))
    const r=.085*(1+.022*Math.max(on,ice)+.004*noise(p.x*34,p.y*34,p.z*34)-.014*Math.exp(-((seam/1.9)**2)))
    pos.setXYZ(i,p.x*r*1.03,p.y*r*.97,p.z*r)
  }
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  // SphereGeometry repeats its first meridian. Join the shading there.
  const ring=145
  for(let j=0;j<=84;j++){
    const a=j*ring,b0=a+144
    p.fromBufferAttribute(g.getAttribute('normal'),a).add(new Vector3().fromBufferAttribute(g.getAttribute('normal'),b0)).normalize()
    norm.setXYZ(a,p.x,p.y,p.z)
    norm.setXYZ(b0,p.x,p.y,p.z)
  }
  b.piece(g,still,0xffffff,'felt')
  for(const s of [-1,1]){
    b.sphere([s*.028,.016,.0815],[.0082,.0105,.0052],0x0a0a0c,'gloss')
    b.sphere([s*.0258,.0202,.0862],[.0022,.0026,.0012],0xffffff,'gloss')
    b.sphere([s*.047,-.008,.0735],[.0098,.0066,.004],0xe58a92,'felt')
    const limb=(points:XYZ[],r:number[])=>b.piece(mesh(chain(points,r,.008),[-.16,-.16,-.06],[.16,.08,.08],.0034,q=>
      rgb(0x1e63ae).map(v=>v*(1+.1*noise(q.x*70,q.y*70,q.z*70))) as XYZ),still,0xffffff,'felt')
    limb([[s*.078,-.008,.012],[s*.105,.006,.025],[s*.126,.026,.032]],[.0125,.012,.0138])
    limb([[s*.034,-.07,.012],[s*.04,-.1,.02],[s*.044,-.112,.041]],[.014,.0135,.0155])
  }
  const smile:XYZ[]=[-.5,-.25,0,.25,.5].map(t=>[t*.046,-.012-.0125*(1-4*t*t),.0868-.11*(t*.046)**2/.085*2.1])
  b.cable(smile,.0017,0x15110f,'felt',18,6)
  // Woven loop used to tie the toy down for launch.
  const loop=new TorusGeometry(.012,.0021,6,24)
  b.piece(loop,new Matrix4().makeTranslation(0,.092,0),0xe7e2d2,'felt')
  return [{name:'plush',build:b}]
}
