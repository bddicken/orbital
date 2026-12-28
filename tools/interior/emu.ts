// The source is a complete EVA suit mounted to a maneuvering unit. In Quest
// only the upper torso, helmet, arm assemblies and PLSS are on the stands.
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import draco3d from 'draco3dgltf'
import {MeshoptSimplifier} from 'meshoptimizer'
import {BufferAttribute,BufferGeometry,Color,Matrix4} from 'three'
import type {Build,Finish} from './mesh'
import {palette as p} from './mesh'
import {label} from './atlas'
import {flag} from './equipment'
import {helmetCover} from './fittings/helmet-cover'
import {workstation} from './fittings/suit-room'

const layers:{g:BufferGeometry;color:Color;finish:Finish}[]=[]
const hand:BufferGeometry[]=[]
export async function prepareSuit(){
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'draco3d.decoder':await draco3d.createDecoderModule(),
  })
  await MeshoptSimplifier.ready
  const glove=await io.read('.work/raw/glove.glb')
  for(const node of glove.getRoot().listNodes()){
    const mesh=node.getMesh()
    if(!mesh)continue
    for(const p of mesh.listPrimitives()){
      const g=new BufferGeometry()
      g.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray() as Float32Array,3))
      g.setAttribute('normal',new BufferAttribute(p.getAttribute('NORMAL')!.getArray() as Float32Array,3))
      g.setIndex(new BufferAttribute(p.getIndices()!.getArray() as Uint32Array|Uint16Array,1))
      g.applyMatrix4(new Matrix4().fromArray(node.getWorldMatrix()))
      g.rotateY(-Math.PI*.5)
      g.scale(.0219,.0219,.0219)
      hand.push(g)
    }
  }
  const doc=await io.read('.work/raw/emu.glb')
  const all=doc.getRoot().listMeshes()[0].listPrimitives()
  for(const id of [0,1,2,9,10,11,12,13,14,15,16,18,19,20,21]){
    const part=all[id],pos=part.getAttribute('POSITION')!.getArray() as Float32Array
    const normal=part.getAttribute('NORMAL')!.getArray() as Float32Array
    const index=part.getIndices()!.getArray()!
    const kept=[]
    // The MMU frame, flight controllers and leg assemblies share materials
    // with the suit. Remove whole disconnected shells by their welded bounds.
    const parent=Array.from({length:pos.length/3},(_,k)=>k)
    const groups=new Map<string,number>()
    function root(v:number){while(parent[v]!==v){parent[v]=parent[parent[v]];v=parent[v]}return v}
    function union(a:number,b:number){parent[root(a)]=root(b)}
    for(let i=0;i<parent.length;i++){
      const key=[pos[3*i],pos[3*i+1],pos[3*i+2]].map(v=>Math.round(v*8000)).join('/')
      if(groups.has(key))union(i,groups.get(key)!)
      groups.set(key,i)
    }
    for(let i=0;i<index.length;i+=3){union(index[i],index[i+1]);union(index[i],index[i+2])}
    const parts=new Map<number,{front:number;rear:number;top:number;bottom:number}>()
    for(let i=0;i<parent.length;i++){
      const c=root(i)
      if(!parts.has(c))parts.set(c,{front:2,rear:-2,top:2,bottom:-2})
      const bounds=parts.get(c)!
      const y=pos[3*i+1],z=pos[3*i+2]
      bounds.front=Math.min(bounds.front,y)
      bounds.rear=Math.max(bounds.rear,y)
      bounds.top=Math.min(bounds.top,z)
      bounds.bottom=Math.max(bounds.bottom,z)
    }
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      const bounds=parts.get(root(a))!
      if(bounds.rear>.565||bounds.front>.32||bounds.top>.45||
        bounds.top>.38&&bounds.bottom>.6)continue
      if(bounds.bottom>.8&&(pos[3*a+2]+pos[3*b+2]+pos[3*c+2])/3>.455)continue
      if(id===16&&bounds.bottom>.2)continue
      // Disconnect the gloves at the suit's wrist seals. On the stand the
      // crew stows the gloves separately, and the MMU handgrips are absent.
      if((id===0&&bounds.top>.30&&bounds.bottom<.55)||(id===1&&bounds.top>.42))continue
      if((id===0||id===2)&&bounds.top>.27&&bounds.bottom>.59&&bounds.rear-bounds.front>.41)continue
      kept.push(a,b,c)
    }
    if(!kept.length)continue
    let tris=new Uint32Array(kept)
    if(tris.length>1150){
      const ratio=[16,18].includes(id)?.03:.40
      const [smaller]=MeshoptSimplifier.simplify(tris,pos,3,Math.floor(tris.length*ratio/3)*3,.0012,['ErrorAbsolute','Prune','Permissive'])
      tris=new Uint32Array(smaller)
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(pos,3))
    g.setAttribute('normal',new BufferAttribute(normal,3))
    g.setIndex(new BufferAttribute(tris,1))
    const color=new Color(...part.getMaterial()!.getBaseColorFactor().slice(0,3))
    if(id===13)color.set(0xb67c5c)
    if([11,20,21].includes(id))color.set(0xc6c7bd)
    if(id===15)color.set(0x978b76)
    if(id===9)color.set(0x993323)
    const finish:Finish=id===13?'visor':[0,2,10].includes(id)?'soft':id===18?'lamp':[1,12,15,16].includes(id)?'metal':'paint'
    layers.push({g,color,finish})
  }
}
const turn=.265,c=Math.cos(turn),s=Math.sin(turn)
const pose=new Matrix4().set(-c,-s,0,0,0,0,-1,.188,s,-c,0,.368,0,0,0,1)
export function suit(b:Build,x:number,y:number,z:number,angle:number) {
  b.at([x,y,z],()=>{
    b.box([0,.087,.079],[.515,.787,.21],0xcfcec7,'soft',.033)
    for(const item of layers)b.piece(item.g,pose,item.color,item.finish)
    helmetCover(b,angle<0?3006:3015)
    // Protective over-cover, sunshade lip and stitched insulation.
    b.box([0,.548,.317],[.274,.083,.216],0xd5cdbd,'soft',.034)
    b.box([0,.542,.428],[.248,.048,.045],0xc7b99f,'soft',.014)
    b.box([0,.541,.449],[.202,.016,.009],0x797164,'rubber',.003)
    b.cable([[-.152,.437,.378],[-.126,.496,.399],[0,.521,.436],[.125,.492,.404],[.154,.449,.37]],.012,p.alum,'metal',24,8)
    b.cable([[-.173,.219,.296],[-.134,.18,.417],[0,.17,.47],[.136,.18,.412],[.169,.217,.308]],.011,p.white,'soft',20)
    b.box([-.059,.131,.472],[.116,.059,.024],p.cream,'soft',.011)
    b.decal([-.059,.13,.485],.091,.038,label('D C M','#dedac8','#2c3333',96,34))
    b.box([.121,.126,.474],[.054,.059,.024],p.gray,'metal',.007)
    b.disc([.119,.125,.491],.016,.016,p.gold)
    for(const side of [-1,1]){
      b.box([side*.304,.032,.078],[.04,.96,.047],p.gray,'metal')
      b.box([side*.296,.031,.102],[.016,.89,.017],p.alum,'metal')
      b.at([side*.189,.48,.303],()=>{
        b.box([0,0,0],[.081,.141,.127],0xd1c9b4,'soft',.017)
        b.box([0,0,.059],[.069,.129,.019],p.gray,'metal',.008)
        for(const d of [-1,1]){
          b.disc([0,d*.029,.073],.024,.026,p.alum)
          b.disc([0,d*.029,.089],.018,.011,0x53636f,'metal')
          b.disc([0,d*.029,.097],.012,.003,0xd9d6c1,'paint')
          b.disc([d*.025,.054,.069],.004,.004,p.black,'metal',6)
        }
      },[.075,side*.11,side*-.114])
      b.at([side*.306,.066,.41],()=>{
        b.box([0,0,0],[.133,.091,.026],p.cream,'soft',.011)
        if(side===1)flag(b,0,0,.015,'US',.104)
        else{
          b.box([0,0,.014],[.105,.052,.007],p.padded,'soft')
          b.decal([0,0,.018],.084,.026,label(angle<0?'EV 1':'EV 2','#f1eee1','#1b1d1e',96,32))
        }
        for(let k=0;k<13;k++){
          for(const sy of [-1,1])b.box([.0095*(k-6),sy*.039,.013],[.0063,.0016,.0015],0xb6b4a9,'soft')
        }
      },[.129,side*.152,-side*.412])
      for(const k of [-1,1])b.disc([side*.298,k*.329,.121],.011,.012,p.blue)
      b.at([side*.412,-.213,.565],()=>{
        b.disc([0,0,-.024],.093,.052,0xe3e0d2,'soft')
        b.disc([0,0,.01],.086,.086,side<0?0x26618e:0x9c3631)
        b.disc([0,0,.037],.087,.009,p.silver)
        b.disc([0,0,.056],.078,.019,p.alum)
        b.hoop([0,0,.061],.07,.008,p.gray)
        b.disc([0,0,.067],.062,.011,0x373b3c,'rubber')
        b.hoop([0,0,.072],.056,.003,0x585e60,'rubber')
        b.disc([0,0,.073],.0525,.004,0x202225,'rubber')
        b.decal([0,0,.076],.065,.013,label('PLUG','#22282b','#838686',62,16))
        for(let k=0;k<10;k++)b.disc([.069*Math.cos(k*.628),.069*Math.sin(k*.628),.07],.004,.009,p.silver,'metal',6)
      },[.28,-side*.47,0])
    }
    b.at([0,-.259,.232],()=>{
      b.hoop([0,0,0],.216,.023,0xbcc2c3,'metal')
      b.hoop([0,0,.029],.211,.011,0x253147,'rubber')
      b.disc([0,0,.026],.206,.028,p.dark,'rubber')
    },[Math.PI*.5,0,0])
    b.box([.018,-.012,.558],[.296,.166,.043],0xc5c7c4,'metal',.008)
    b.box([.019,.011,.582],[.21,.046,.011],0x2a373b,'rubber')
    b.decal([.018,.011,.589],.192,.034,label('    STANDBY    ','#293935','#a4b495',224,40))
    for(const side of [-1,1]){
      b.box([side*.135,-.007,.583],[.019,.122,.014],0x93938b,'metal',.003)
      for(let k=-1;k<=1;k++)b.disc([side*.135,k*.053-.006,.593],.005,.009,p.bolt,'metal',6)
    }
    b.decal([.024,.053,.584],.188,.024,label('EMU   •   '+(angle<0?'3006':'3015'),'#eeeadc','#272924'))
    b.decal([.024,-.058,.582],.198,.023,label('O2    FAN    PUMP    MODE','#dddcd5','#302c26'))
    for(let n=0;n<5;n++){
      b.disc([-.069+n*.044,-.029,.588],.013,.016,n===0?p.red:n===4?p.blue:p.gray)
      b.box([-.069+n*.044,-.031,.6],[.004,.018,.01],p.alum,'metal')
    }
    b.disc([-.102,.011,.585],.012,.008,p.gold)
    workstation(b,angle<0?8:6)
    const loops=[[-.143,.5,.721,0xcac4b6],[.107,.498,.644,0x9c9b92],[.071,.499,.603,0x343438]]
    for(const [ax,az,h,tint] of loops){
      const sign=Math.sign(ax)
      b.disc([ax,-.113,az],.033,.089,sign>0?p.blue:p.red)
      b.cable([[ax,-.113,az+.04],[ax,-.142,az+.13],[ax*1.3,-h*.55,az+.103],[sign*.202,-h,.35],[sign*.446,-h*.86,.254],[sign*(ax===.071?.478:.522),-.391,.1]],ax===.071?.009:.019,tint,'soft',36,12)
      // Quick disconnects on the wall outlet.
      if(sign<0||ax>.1){
        b.rod([sign*.522,-.42,.112],[sign*.522,-.384,.096],.027,p.alum,'metal',18)
        b.box([sign*.522,-.372,.04],[.075,.085,.13],p.silver,'metal',.008)
      }else{
        b.rod([.478,-.415,.108],[.478,-.386,.098],.013,p.bolt,'metal',14)
        b.box([.478,-.378,.05],[.03,.04,.12],p.silver,'metal',.004)
      }
    }
  },[0,angle,0])
}

export function stowedGloves(b:Build,y:number){
  b.box([0,y,0],[1.014,.28,.184],0xd0cbbb,'soft',.021)
  for(let i=0;i<4;i++){
    const side=i%2===0?-1:1
    const x=(i-1.5)*.231
    b.at([x,y,.1],()=>{
      b.box([0,0,0],[.218,.249,.052],p.white,'paint',.01)
      b.box([0,0,.03],[.178,.194,.023],0x807969,'rubber',.016)
      b.disc([0,0,.057],.082,.051,p.cream,'soft')
      b.disc([0,0,.087],.076,.018,side===1?0x823732:p.blue)
      b.disc([0,0,.1],.075,.015,p.alum)
      b.decal([0,-.108,.028],.131,.023,label('EVA   '+(i<2?'1':'2')+'     '+(side===1?'R':'L'),'#ece7d8','#292727',126,29))
      b.at([0,0,.217],()=>{
        for(const [j,g] of hand.entries())b.piece(g,new Matrix4().makeScale(side,1,1),j===0?p.padded:0x464f56,'soft')
      },[-.2,side*.065,side*.967])
    })
  }
}

// White glove shell and dark palm insert, centred about the wrist seam.
export function glove(b:Build,side:number){
  for(const [i,mesh] of hand.entries())b.piece(mesh,new Matrix4().makeScale(side*.934,.934,.934),
    i===0?0xdedbd1:0x726f60,'soft')
}
