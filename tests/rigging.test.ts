import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BufferGeometry,CatmullRomCurve3,DoubleSide,Float32BufferAttribute,Matrix4,Ray,Triangle,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {laptop} from '../tools/interior/fittings/notebook'
import {ChainPath} from '../src/station/cable-carrier'
import {deckWindows} from '../src/station/layout'
import {serviceLid,serviceOpening} from '../src/station/service-window'
import {Routing} from '../tools/interior/fittings/routing'
import {Build,Random} from '../tools/interior/mesh'
import {lidAxis,lidTurn,nose} from '../tools/vehicles/dragon-nose'
import {pressureShell} from '../tools/vehicles/crew-dragon'
import {separate} from '../tools/interior/layers'
import {lamp,panel,strap} from '../tools/interior/fittings/rassvet-panel'
import {glovebox} from '../tools/interior/fittings/glavboks'
import {flagLine} from '../tools/interior/fittings/jem-airlock'
import {hole,sheet,stamp} from '../tools/interior/fittings/punch'
import {avionics} from '../tools/interior/fittings/bishop-bay'
import {plaque} from '../tools/interior/fittings/lettering'
import {airCleaner} from '../tools/interior/fittings/zarya-equipment'
import {luminaire} from '../tools/interior/fittings/cabin-panels'
import {railBlue} from '../tools/interior/fittings/hatchware'
import {ssd305,taskLight} from '../tools/interior/fittings/ssd305'
import {foodCase,foodStack} from '../tools/interior/fittings/zarya-food'
import {zaryaWall} from '../tools/interior/fittings/zarya-wall'
import {livingDeck} from '../tools/interior/fittings/zvezda-living'
import {observationDeck} from '../tools/interior/fittings/zvezda-window'
import {absorber} from '../tools/interior/fittings/airlock'
import {crate,waterBag} from '../tools/interior/fittings/stowed-cargo'
import {bag} from '../tools/interior/textiles'
import {Restraints} from '../tools/interior/fittings/cargo-strap'
import {CargoNet} from '../tools/interior/fittings/cargo-net'
import {hygiene} from '../tools/interior/fittings/hygiene'
import {annulus} from '../tools/interior/fittings/rings'
import {manometer} from '../tools/interior/fittings/minilab'
import {orlan} from '../tools/interior/orlan'
import {connections} from './attachments'

test('both Orlan suits have seated gloves, controls and outward-facing gold visors',()=>{
  for(const side of [-1,1]){
    const suit=new Build(true)
    orlan(suit,new Random(8207+side),side)
    const positions:number[]=[],indices:number[]=[]
    for(const part of suit.allBatches()){
      // Printed ink and the anti-glare covers sit just above their faces.
      if(['print','instrumentGlass','lamp'].includes(part.finish))continue
      const start=positions.length/3
      for(const p of part.positions)positions.push(p)
      for(const i of part.indices)indices.push(start+i)
    }
    const root=connections(positions,indices)
    assert.equal(new Set(indices.map(root)).size,1)

    // Exclude the mirrors on the wrists. A double-sided material still
    // renders if inverted, but the bake would trace into the helmet.
    const visor=suit.batch('visor')
    let facing=0,samples=0
    for(const i of new Set(visor.indices)){
      if(visor.positions[i*3+1]<.3)continue
      facing+=visor.normals[i*3+2]
      samples++
    }
    assert.ok(samples>0&&facing/samples>.5)
  }
})

test('the folded Orlan sleeves and legs do not pass through themselves at bent joints',()=>{
  let checked=0
  for(const side of [-1,1]){
    const suit=new Build(true),loft=suit.loft.bind(suit)
    // Inspect the continuous fabric before it is cut into panels. The
    // seam vertices are still shared here, including the sewn stripes.
    suit.loft=(rows,...args)=>{
      const n=rows[0].length
      if(rows.length>32&&n>=20){
        const indices:number[]=[]
        for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
          const a=n*i+j,b=n*i+(j+1)%n
          indices.push(a,b,b+n,a,b+n,a+n)
        }
        const geometry=new BufferGeometry()
        geometry.setAttribute('position',new Float32BufferAttribute(rows.flat(2),3))
        geometry.setIndex(indices)
        const tree=new MeshBVH(geometry,{indirect:true})
        const crossed=tree.bvhcast(tree,new Matrix4(),{
          intersectsTriangles(a,b,i,j){
            if(i>=j)return false
            for(let p=0;p<3;p++)for(let q=0;q<3;q++)if(indices[3*i+p]===indices[3*j+q])return false
            return a.intersectsTriangle(b,undefined,true)
          },
        })
        assert.ok(!crossed,'crossed cloth on suit '+side+' near '+rows[0][0])
        geometry.dispose()
        checked++
      }
      loft(rows,...args)
    }
    orlan(suit,new Random(8207+side),side)
  }
  assert.equal(checked,8)
})

test('the overhead carrier stays connected and takes up the slide travel without stretching',()=>{
  const fixed=new Vector3(.141,.198,-.139),moving=new Vector3(-.021,.198,-.404)
  const delta=new Vector3(0,0,.456)
  const path=new ChainPath({fixed:fixed.toArray(),moving:moving.toArray(),lead:.032},delta)
  const end=new Vector3(),p=new Vector3(),q=new Vector3()
  for(let i=0;i<=100;i++){
    const t=i/100
    assert.ok(path.point(0,t,p).distanceTo(fixed)<1e-8)
    end.copy(moving).addScaledVector(delta,t)
    assert.ok(path.point(path.length,t,q).distanceTo(end)<1e-8)
    for(let j=1;j<=path.steps;j++){
      path.point(path.pitch*j,t,q)
      assert.ok(Math.abs(q.distanceTo(p)/path.pitch-1)<.004)
      assert.ok(Math.abs(q.y-.198)<1e-6)
      p.copy(q)
    }
  }
})

test('hose tangents and clearance follow both runs, the arc and the two ferrules',()=>{
  const fixed=new Vector3(.154,-.349,.07),travel=new Vector3(.1,.24,0)
  const forward=travel.clone().normalize(),inward=new Vector3(0,0,-1),lead=.217
  const moving=fixed.clone().addScaledVector(inward,.362).addScaledVector(forward,.011)
  const path=new ChainPath({fixed:fixed.toArray(),moving:moving.toArray(),lead},travel)
  const here=new Vector3(),ahead=new Vector3(),behind=new Vector3(),tangent=new Vector3()
  for(const t of [0,.15,.61,1]){
    const bend=lead+t*travel.length()*.5
    for(const s of [.006,bend-.001,bend,bend+.064,bend+Math.PI*path.radius,path.length-.005]){
      path.point(s,t,here,tangent)
      path.point(s+.00001,t,ahead)
      path.point(s-.00001,t,behind)
      assert.ok(ahead.sub(behind).normalize().distanceTo(tangent)<.00002)
      assert.ok(path.distance(here,t)<1e-8)
      assert.ok(Math.abs(path.distance(here.addScaledVector(path.up,.016),t)-.016)<1e-8)
    }
    const before=fixed.clone().addScaledVector(forward,-.031)
    const after=moving.clone().addScaledVector(travel,t).addScaledVector(forward,-.019)
    assert.ok(Math.abs(path.distance(before,t)-.031)<1e-8)
    assert.ok(Math.abs(path.distance(after,t)-.019)<1e-8)
  }
})

test('preparing a pair of overlapping hoses moves their bends while leaving both connectors seated',()=>{
  const routing=new Routing()
  let count=0
  for(const s of [-1,1]){
    const a:[number,number,number]=[-.21,.061*s,0],b:[number,number,number]=[.21,-.061*s,0]
    routing.add([a,[0,0,.1+.002*s],b],.011,points=>{
      count++
      assert.ok(new Vector3(...points[0]).distanceTo(new Vector3(...a))<1e-8)
      assert.ok(new Vector3(...points.at(-1)!).distanceTo(new Vector3(...b))<1e-8)
    })
  }
  const {gap}=routing.render()
  assert.ok(gap>0)
  assert.equal(count,2)
})

test('turned faces and barrels keep their physical scale when the assembly is rotated and batched',()=>{
  const make=(rotation:number)=>{
    const b=new Build()
    b.at([.533,.478,-.186],()=>{
      b.disc([0,.1,.134],.161,.218,0x92a3af,'machined',19)
      annulus(b,[0,-.258,.098],.109,.074,.032,0x718392,'machined',25)
    },[rotation,-1.2*rotation,rotation*.53])
    return b.batch('machined')
  }
  const {uv,positions}=make(0)
  assert.deepEqual(make(.791).uv,uv)
  assert.equal(positions.length/3,uv.length/2)
  const radii=uv.filter((u,i)=>!(i%2)&&u>.25)
  assert.ok(radii.length>=75&&radii.length<uv.length/2-75)
  const set=new Set<number>()
  for(let i=0;i<uv.length;i+=2){
    if(uv[i]<.25)continue
    const r=Math.hypot(uv[i]-.62,uv[i+1]-.5)
    set.add(Math.round(r*1000))
  }
  for(const mm of [0,74,109,161])assert.ok(set.has(mm),'radius '+mm)
  assert.ok(uv.every(value=>value>=0&&value<=1))
})
test('turned parts share their barrel normals around the seam and keep a sharp bore',()=>{
  const b=new Build(),n=24
  annulus(b,[0,0,0],.105,.04,.032,0xbbbbbb,'machined',n)
  const {normals,positions,indices}=b.batch('machined')
  assert.equal(positions.length,6*2*n*3)
  assert.equal(indices.length,6*n*6)
  const axis=new Vector3(),p=new Vector3()
  for(let j=0;j<n;j++){
    const first=6*j
    axis.fromArray(normals,first)
    p.fromArray(positions,first).setZ(0).normalize()
    assert.ok(axis.distanceTo(p)<1e-7)
    assert.ok(axis.fromArray(normals,first+6*n*2).z>.99999)
    assert.ok(axis.fromArray(normals,first+6*n*4).distanceTo(p.negate())<1e-7)
  }
})

test('the computer leads seat in the tray and dock without crossing the case or one another',()=>{
  for(const [tilt,size,side] of [[-.678,.94,-1],[-1.35,.964,1],[-1.6,1,-1],[-1.26,1.1,-1]]){
    const rack=size===1.1
    const b=new Build(),leads:{curve:CatmullRomCurve3;radius:number}[]=[]
    // Leave the cables out of the collision mesh. An end must land in
    // the connector, and the rest of each curve needs room for its jacket.
    b.cable=(path,radius)=>{leads.push({curve:new CatmullRomCurve3(path.map(p=>b.point(p))),radius})}
    b.at([.346,.27,.114],()=>{
      if(rack)laptop(b,[-.017,.26,.364],[-.068,-.093,.013],{
        foot:[0,.151,.128],elbow:[-.014,.127,.209],power:[[-.207,.013,.218],[-.28,-.24,.128]],
        data:[[.179,.077,.223],[.215,-.07,.207],[.24,-.27,.128]],
      },0,size,tilt)
      else laptop(b,[.072,.269,.242],[.15,.24,-.06],{pin:[.071,.226,.112],side},1,size,tilt)
    },[-.32,.14,1.428])
    assert.equal(leads.length,rack?4:2)
    const g=new BufferGeometry(),xyz:number[]=[],indices:number[]=[]
    for(const batch of b.batches.values()){
      const offset=xyz.length/3
      xyz.push(...batch.positions)
      for(const i of batch.indices)indices.push(offset+i)
    }
    g.setAttribute('position',new Float32BufferAttribute(xyz,3))
    g.setIndex(indices)
    const tree=new MeshBVH(g)
    const paths=leads.map(({curve,radius})=>{
      for(const t of [0,1])assert.ok(tree.closestPointToPoint(curve.getPoint(t))!.distance<.0065)
      const path=curve.getSpacedPoints(64)
      for(const p of path.slice(5,-5))assert.ok(tree.closestPointToPoint(p)!.distance>radius)
      return path
    })
    for(const [i,path] of paths.entries())for(let j=0;j<i;j++){
      const clearance=leads[i].radius+leads[j].radius
      for(const p of path)for(const q of paths[j])assert.ok(p.distanceToSquared(q)>clearance**2)
    }
  }
})

// Work from physical pieces, not just their bounding boxes. A screw
// hovering above a plate has no chain of triangle contacts to the wall.
// Printing is a separate surface and cannot hold a fitting in place.
function solids(b:Build){
  const geometry=new BufferGeometry(),points:number[]=[],indices:number[]=[],owner:number[]=[]
  const components:number[]=[]
  for(const batch of b.batches.values()){
    if(batch.finish==='print')continue
    const base=points.length/3
    for(const coord of batch.positions)points.push(coord)
    for(const id of batch.indices)indices.push(base+id)
    for(const [j,part] of batch.pieces.entries()){
      const end=batch.pieces[j+1]?.index??batch.indices.length
      for(let k=part.index;k<end;k+=3)owner.push(components.length)
      components.push(components.length)
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setIndex(indices)
  return {tree:new MeshBVH(geometry,{indirect:true}),owner,components}
}

function mounted(b:Build){
  const {tree,owner,components}=solids(b)
  const root=(i:number)=>{
    while(i!==components[i]){components[i]=components[components[i]];i=components[i]}
    return i
  }
  let left=components.length
  tree.bvhcast(tree,new Matrix4(),{
    intersectsTriangles:(a,c,i,j)=>{
      const x=root(owner[i]),y=root(owner[j])
      if(x!==y&&a.intersectsTriangle(c,undefined,true)){
        components[y]=x
        left--
      }
      return left===1
    },
  })

  assert.equal(left,1,'separate groups of hardware')
  return tree
}

test('Dragon’s pressure shell has a continuous skin between the nose seal and trunk ring',()=>{
  const body=new Build(true)
  pressureShell(body)
  const edges=new Map<string,number>(),rows:number[]=[]
  const vertices=new Map<string,number>()
  for(const {positions,indices} of body.batches.values()){
    const vertex=Array.from({length:positions.length/3},(_,i)=>{
      const key=positions.slice(i*3,i*3+3).map(v=>Math.round(v*1e5)).join(',')
      if(!vertices.has(key))vertices.set(key,rows.push(positions[3*i+2])-1)
      return vertices.get(key)!
    })
    for(let i=0;i<indices.length;i+=3){
      const [a,b,c]=indices.slice(i,i+3).map(j=>vertex[j])
      if(a===b||a===c||b===c)continue
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const key=u<v?u+','+v:v+','+u
        edges.set(key,(edges.get(key)??0)+(u<v?1:-1))
      }
    }
  }
  // Paired edges cancel across paint, glass, ink and bare metal.
  let nose=0,tail=0
  for(const [key,balance] of edges)if(balance){
    assert.equal(Math.abs(balance),1)
    const edge=key.split(',').map(i=>rows[Number(i)])
    if(edge.every(z=>Math.abs(z-.379)<1e-5))nose++
    else if(edge.every(z=>Math.abs(z-3.611)<1e-5))tail++
    else assert.fail('open hull between '+edge.join(' and ')+' m')
  }
  assert.equal(nose,144)
  assert.equal(tail,144)
})

test('Dragon’s nose cover clears the forward shield, optics and hinge throughout its swing',()=>{
  const body=new Build(true),lid=new Build(true)
  nose(body,lid)
  const fixed=mounted(body),moving=mounted(lid)
  const [,y,z]=lidAxis
  const axis=new Matrix4().makeTranslation(0,y,z),back=axis.clone().invert()
  const pin=(v:Vector3)=>(v.y-y)**2+(v.z-z)**2<.0291**2
  const seal=(v:Vector3)=>Math.hypot(v.x,v.y)>1.034&&v.z>.3529
  for(let i=0;i<=46;i++){
    const m=axis.clone().multiply(new Matrix4().makeRotationX(lidTurn*(i/46-1))).multiply(back)
    let contacts=0
    const interference=fixed.bvhcast(moving,m,{
      intersectsTriangles(a,c){
        // The two bearings ride on the common pin. Only the closed
        // cover should also make contact with the annular seal.
        if(pin(a.a)&&pin(a.b)&&pin(a.c))return false
        if(!a.intersectsTriangle(c,undefined,true))return false
        if(!i&&seal(a.a)&&seal(a.b)&&seal(a.c)){contacts++;return false}
        return true
      },
    })
    assert.ok(!interference,'interference at '+i*2.5+'°')
    if(!i)assert.ok(contacts>30,'missing perimeter seal')
  }
})

test('pressure dials keep the pointer, arbor and glass mounted above the printed scale',()=>{
  for(const [r,top] of [[.023,.6],[.042,25],[.05,1000],[.07,20]]){
    const b=new Build(true)
    manometer(b,[0,0,0],r,.745,{unit:'test',name:'test',top,red:.75})
    const tree=mounted(b)
    const ray=new Ray(new Vector3(),new Vector3(0,0,1))
    const {positions,indices}=b.batch('print'),p=new Vector3()
    assert.ok(indices.length>300)
    for(let i=0;i<indices.length;i+=3){
      ray.origin.set(0,0,0)
      for(let k=0;k<3;k++)ray.origin.add(p.fromArray(positions,3*indices[i+k]))
      ray.origin.multiplyScalar(1/3)
      const front=tree.raycastFirst(ray,DoubleSide,0,.015)
      assert.ok(front&&front.distance>.0004,'clear of bezel and pointer')
      ray.direction.negate()
      const back=tree.raycastFirst(ray,DoubleSide,0,.0016)
      assert.ok(back&&back.distance>.0003,'scale rests on the dial')
      ray.direction.negate()
    }
  }
})

test('Russian overhead, bulkhead and console lights have mounted lenses and unobstructed emitting faces',()=>{
  for(const fit of [(b:Build)=>luminaire(b,railBlue,1.49),
    (b:Build)=>ssd305(b,[0,0,0],.49,[1,.96,.9]),(b:Build)=>taskLight(b,[0,0,0],.74)]){
    const b=new Build()
    b.fitting('Fixture',[0,0,0],.52,.25,()=>fit(b))
    const tree=mounted(b)
    assert.equal(b.lamps.length,1)
    const {at,u,v}=b.lamps[0]
    assert.ok(u&&v)
    const x=new Vector3(...u),y=new Vector3(...v),normal=x.clone().cross(y).normalize()
    for(const i of [-.88,0,.88])for(const j of [-.8,0,.8]){
      const pt=new Vector3(...at).addScaledVector(x,i).addScaledVector(y,j)
      const ray=new Ray(pt,normal)
      assert.equal(tree.raycastFirst(ray,DoubleSide),null)
      const lens=tree.raycastFirst(new Ray(pt,normal.clone().negate()),DoubleSide)
      assert.ok(lens&&lens.distance>.0005&&lens.distance<.003)
    }
  }
})

test('the FGB ration pulls, retaining bands and spacers remain attached without close-up fittings',()=>{
  for(const i of [0,4,6,8]){
    const b=new Build()
    b.fitting('Container',[0,0,0],.5,.35,()=>foodCase(b,0,0,i,0))
    mounted(b)
  }
  const stack=new Build()
  stack.fitting('Stack',[0,0,0],.5,.35,()=>foodStack(stack,0,0,0,0))
  mounted(stack)
})

test('Zarya’s case walls, water containers and hanging laundry are secured to the panels',()=>{
  for(const [side,i] of [[1,1],[-1,2],[1,8],[-1,3],[-1,9],[1,4],[-1,4]]){
    const b=new Build()
    zaryaWall(b,1.029,1.954,side,i)
    mounted(b)
  }
})

test('Zvezda’s window well, its hinged cover and the adjacent exercise deck retain their supports',()=>{
  const well=new Build()
  observationDeck(well,2.242,-.312,1.952)
  assert.equal(well.moving.length,1)
  const [{mesh,motion}]=well.moving
  const fixed=mounted(well),moving=mounted(mesh)
  const [,y,z]=motion.pivot
  const axis=new Matrix4().makeTranslation(0,y,z),back=axis.clone().invert()
  const journal=(v:Vector3)=>(v.y-y)**2+(v.z-z)**2<.0165**2
  for(let i=0;i<=60;i++){
    const pose=axis.clone().multiply(new Matrix4().makeRotationX(motion.angle*i/60)).multiply(back)
    let contact=0
    fixed.bvhcast(moving,pose,{intersectsTriangles(a,c){
      if(journal(a.a)&&journal(a.b)&&journal(a.c))return false
      if(a.intersectsTriangle(c,undefined,true))contact++
      return false
    }})
    assert.equal(contact>0,i===60,'seat contact at step '+i)
  }
  const deck=new Build()
  livingDeck(deck,2.242,1.132,2)
  mounted(deck)
})

test('the fallback light level follows the projected seal of the actual Zvezda cover',()=>{
  const well=new Build()
  observationDeck(well,2.242,-.312,1.952)
  const [{mesh,motion}]=well.moving
  const {tree}=solids(mesh)
  const [,y,z]=motion.pivot,radius=deckWindows.zvezda!.radius
  const axis=new Matrix4().makeTranslation(0,y,z),back=axis.clone().invert()
  const ray=new Ray(),n=3072
  for(let j=0;j<=20;j++){
    const t=j/20
    const inverse=axis.clone().multiply(new Matrix4().makeRotationX(-motion.angle*t)).multiply(back)
    let gaps=0
    ray.direction.set(0,0,-1).transformDirection(inverse)
    for(let k=0;k<n;k++){
      const r=radius*Math.sqrt((k+.5)/n),a=2.39996323*k
      ray.origin.set(r*Math.cos(a),y-serviceLid.pin+r*Math.sin(a),z+1).applyMatrix4(inverse)
      if(!tree.raycastFirst(ray,DoubleSide))gaps++
    }
    assert.ok(Math.abs(serviceOpening(t)-gaps/n)<.006,'projected area at '+t)
  }
})

test('the Rassvet lamp, bent ribs and elastic links stay attached with or without fine fittings',()=>{
  for(const full of [false,true]){
    const b=new Build(full)
    b.fitting('Lamp panel',[0,0,0],.5,.72,()=>{
      panel(b,.5,.72,0xe0ded4)
      lamp(b,'302',20)
      strap(b,[-.195,-.29,.021],[.195,-.29,.021])
    })
    assert.equal(b.lamps.length,1)
    mounted(b)
  }
})

test('Rassvet’s glove ports open into attached sleeves, with no acrylic across the bores',()=>{
  for(const full of [false,true]){
    const b=new Build(full)
    b.fitting('Glovebox',[0,0,0],.82,.78,()=>glovebox(b))
    assert.equal(separate(b).pairs,0,'flush surfaces in the chamber')
    const tree=mounted(b),ray=new Ray(new Vector3(),new Vector3(0,0,-1))
    for(const s of [-1,1])for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
      if(i*i+j*j>100)continue
      ray.origin.set(s*.19+i*.0086,-.115+j*.0086,.245)
      const hit=tree.raycastFirst(ray,DoubleSide)
      assert.ok(hit&&hit.distance>.065&&hit.distance<.445,'through the pane to the sleeve or glove')
    }
  }
})

test('the hygiene compartment stays connected with or without fine fittings',()=>{
  for(const full of [true,false]){
    const b=new Build(full)
    hygiene(b,new Random(41),1.3895,1.9536)
    mounted(b)
  }
})

test('bag straps, zipper and inventory pocket stay sewn to the fabric across different loads',()=>{
  const ray=new Ray(new Vector3(),new Vector3(0,0,-1))
  const cases=[
    ['transfer',23,.234,.52,.17],['transfer',31,1.156,.61,.145],['transfer',17,.45,.238,.26],
    ['large',5,.94,.56,.444],['flap',18,.51,.53,.23],['net',9,.51,.58,.24],['labelled',321,.48,.6,.26],
  ] as const
  for(const [kind,seed,w,h,d] of cases){
    const b=new Build()
    bag(b,new Random(seed),[0,0,0],w,h,d,.37,{kind})
    const tree=mounted(b)
    const {positions,indices}=b.batch('print')
    assert.ok(indices.length)
    const p=new Vector3()
    for(let i=0;i<indices.length;i+=3){
      const center=ray.origin.set(0,0,0)
      for(let k=0;k<3;k++)center.add(p.fromArray(positions,3*indices[i+k]))
      center.multiplyScalar(1/3)
      const z=center.z
      center.z=1
      const hit=tree.raycastFirst(ray,DoubleSide)
      assert.ok(hit&&z-hit.point.z>.003&&z-hit.point.z<.016,'inventory card clears and follows the lid')
    }
  }
})

test('both faces of a punched wheel are free of collapsed triangles and the bores keep their walls',()=>{
  // The symmetric wells on the Kibo furnace wheel produce aligned
  // triangulation bridges. A line can register as a hit far from the wheel.
  for(const thickness of [0,.005]){
    const b=new Build(),profile=sheet(.068,.068,.019)
    for(let i=0;i<15;i++){
      const t=i*Math.PI*2/15
      hole(profile,.0245*Math.sin(t),.0245*Math.cos(t),.00391)
    }
    hole(profile,0,0,.0061)
    stamp(b,profile,0,thickness,0xffffff,'metal',5)
    const {positions,indices}=b.batches.get('metal')!
    const face=new Triangle()
    let front=0,back=0,wall=0
    for(let i=0;i<indices.length;i+=3){
      face.a.fromArray(positions,3*indices[i])
      face.b.fromArray(positions,3*indices[i+1])
      face.c.fromArray(positions,3*indices[i+2])
      assert.ok(face.getArea()>1e-12)
      if(face.a.z!==face.b.z||face.a.z!==face.c.z)wall++
      else if(face.a.z<-.001)back++
      else front++
    }
    assert.ok(front>0)
    assert.equal(back,thickness?front:0)
    // Eight outside edges and ten segments around each of sixteen holes.
    assert.equal(wall,thickness?2*(8+16*10):0)
  }
})

test('the cord and stitches clear both faces of all fifteen flags in Kibo',()=>{
  const b=new Build(),span=1.72
  flagLine(b,[0,0,0],span)
  const {tree}=solids(b),{positions,indices,uv}=b.batch('print')
  const panels=new Set<number>(),ray=new Ray(),tri=new Triangle()
  for(let i=0;i<indices.length;i+=3){
    for(const [j,p] of [tri.a,tri.b,tri.c].entries())p.fromArray(positions,3*indices[i+j])
    panels.add(Math.floor(uv[indices[i]*2]))
    for(const [a,c] of [[.33,.33],[.08,.08],[.84,.08],[.08,.84]]){
      ray.origin.copy(tri.a).multiplyScalar(a).addScaledVector(tri.b,c).addScaledVector(tri.c,1-a-c)
      for(const s of [-1,1]){
        ray.direction.set(0,0,s)
        assert.equal(tree.raycastFirst(ray,DoubleSide,0,.014),null)
      }
    }
  }
  assert.equal(panels.size,15)
})

test('the connectors and tags of the Bishop electronics share the slope of each case',()=>{
  for(const d of [.135,.142,.15,.155]){
    const b=new Build(true)
    avionics(b,{w:.37,l:.42,d,name:'Controller',serial:2,face:['signal','plug','blank','power'],switches:true})
    const {tree}=solids(b),{positions,normals}=b.batch('print')
    const expected=new Vector3(0,.04-d,.085).normalize()
    const ray=new Ray()
    let labels=0
    for(let i=0;i<positions.length;i+=3){
      ray.origin.fromArray(positions,i)
      ray.direction.fromArray(normals,i)
      if(ray.direction.y>-.5)continue
      assert.ok(ray.direction.distanceTo(expected)<1e-6)
      ray.direction.negate()
      const face=tree.raycastFirst(ray,DoubleSide)
      // The ON/OFF legends have their own small switch plates.
      assert.ok(face&&face.distance>.0004&&face.distance<.0008)
      labels++
    }
    assert.ok(labels>=20)
  }
})

test('the lettering and margins tile each plaque once, even seen along the aisle',()=>{
  for(const [text,w,h] of [['В',.018,.07],['КЛАПАН  КВД',.13,.02],['ОБОРУДОВАНИЕ  НА',.2,.024]] as const){
    const b=new Build()
    plaque(b,[0,0,0],w,h,text)
    const {positions,indices}=b.batch('print')
    const surface=new BufferGeometry()
    surface.setAttribute('position',new Float32BufferAttribute(positions,3))
    surface.setIndex(indices)
    const tree=new MeshBVH(surface),ray=new Ray(new Vector3(),new Vector3(1,.042,-.073).normalize())
    const tri=new Triangle()
    let area=0
    for(let i=0;i<indices.length;i+=3){
      for(const [j,p] of [tri.a,tri.b,tri.c].entries())p.fromArray(positions,3*indices[i+j])
      area+=tri.getArea()
    }
    assert.ok(Math.abs(area-w*h)<1e-9)
    for(let i=0;i<127;i++)for(const y of [-.493,-.28,.12,.47]){
      ray.origin.set(w*((i+.363)/127-.5),y*h,0).addScaledVector(ray.direction,-.54)
      const hits=tree.raycast(ray,DoubleSide)
      assert.equal(hits.length,1)
      assert.ok(Math.abs(hits[0].distance-.54)<1e-7)
    }
  }
})

test('the air cleaner has an open intake and all its lettering sits on the housing',()=>{
  const b=new Build(true)
  airCleaner(b,[0,0,0])
  const tree=solids(b).tree
  const ray=new Ray(new Vector3(-.0344,.054,1),new Vector3(0,0,-1))
  const hit=tree.raycastFirst(ray,DoubleSide)
  assert.ok(hit&&hit.point.z<.26&&hit.point.z>.24)
  const {positions,normals}=b.batch('print')
  assert.ok(positions.length>0)
  for(let i=0;i<positions.length;i+=3){
    ray.origin.fromArray(positions,i)
    ray.direction.fromArray(normals,i).negate()
    const plate=tree.raycastFirst(ray,DoubleSide)
    assert.ok(plate&&plate.distance>.0004&&plate.distance<.001)
  }
})

test('the cartridge label sits on each barrel facet including the paper edges',()=>{
  const b=new Build(true)
  absorber(b)
  const {positions,indices}=b.batch('print'),tree=solids(b).tree
  const ray=new Ray(),p=new Vector3()
  assert.ok(indices.length>0)
  for(let i=0;i<indices.length;i+=3){
    ray.origin.set(0,0,0)
    for(let j=0;j<3;j++)ray.origin.add(p.fromArray(positions,3*indices[i+j]))
    ray.origin.divideScalar(3)
    ray.direction.set(0,-ray.origin.y,.088-ray.origin.z).normalize()
    const barrel=tree.raycastFirst(ray,DoubleSide)
    assert.ok(barrel&&barrel.distance>.0008&&barrel.distance<.0011)
  }
})

test('both crate handholds open into the foam with or without fine fittings',()=>{
  for(const full of [true,false]){
    const b=new Build(full),w=.456,d=.31
    crate(b,new Random(6),[0,0,0],w,.255,d,0,'C3P4-20')
    const tree=full?solids(b).tree:mounted(b)
    for(const side of [-1,1]){
      const ray=new Ray(new Vector3(side,0,d-.075/2),new Vector3(-side,0,0))
      const grip=tree.raycastFirst(ray,DoubleSide)
      assert.ok(grip&&Math.abs(grip.point.x-side*(w/2-.035))<1e-6)
      ray.origin.y=.092
      const rim=tree.raycastFirst(ray,DoubleSide)
      assert.ok(rim&&Math.abs(rim.point.x-side*w/2)<1e-6)
    }
  }
})

test('the technical water warning follows the folds without cutting into the fabric',()=>{
  const ray=new Ray(new Vector3(),new Vector3(0,0,-1)),p=new Vector3()
  for(const [radius,length] of [[.135,.32],[.158,.47],[.18,.56]]){
    const b=new Build(true)
    waterBag(b,new Random(6),[0,0,0],radius,length,true)
    const {tree}=solids(b),{positions,indices}=b.batch('print')
    assert.ok(indices.length)
    for(let i=0;i<indices.length;i+=3){
      ray.origin.set(0,0,0)
      for(let k=0;k<3;k++)ray.origin.add(p.fromArray(positions,3*indices[i+k]))
      const z=ray.origin.multiplyScalar(1/3).z
      ray.origin.z=1
      const hit=tree.raycastFirst(ray,DoubleSide)
      assert.ok(hit&&z-hit.point.z>.0015&&z-hit.point.z<.0035)
    }
  }
})

test('restraints wrap the loaded strip including wide faces and streamed fittings',()=>{
  const b=new Build()
  b.at([.94,-.1,.31],()=>{
    b.box([0,0,.7],[.96,.92,.13],0xcccccc,'metal')
    const load=new Restraints(b)
    // None of the crate corners are in the contact strip.
    b.box([0,0,.1],[.63,.39,.2],0x898989,'polymer')
    b.fitting('Latch',[0,0,.2],.04,.055,()=>b.detail(()=>{
      b.box([.08,0,.03],[.04,.055,.06],0x494949,'metal')
    }))
    const path=load.path([-.45,0,.04],[.45,0,.04],.016,.006)
    assert.ok(Math.abs(Math.max(...path.map(p=>p[2]))-.266)<1e-6)
    for(const x of [-.315,.06,.1,.315]){
      const i=path.findIndex(p=>p[0]>=x)
      const [a,,z]=path[i-1],[c,,h]=path[i]
      const height=z+(h-z)*(x-a)/(c-a)
      assert.ok(height>(Math.abs(x)>.3?.205:.265))
    }
  },[.87,-.59,1.92])
})

test('small differences in buckle width survive the rounded box cache across rooms',()=>{
  for(const width of [.041763,.041849,.041763]){
    const room=new Build()
    room.box([0,0,0],[width,width,.036],0xaaaaaa,'metal',.008)
    const box=new Box3().setFromArray(room.batch('metal').positions)
    assert.ok(Math.abs(box.max.x-box.min.x-width)<1e-7)
  }
})

test('the return on a cargo belt closes behind the parcel without loose anchors',()=>{
  const b=new Build(),load=new Restraints(b)
  b.box([0,0,.16],[.45,.65,.32],0x888888)
  load.strap([.07,-.28,-.016],[.07,.28,-.016],.03,0x7586a1,0,true)
  const {positions,indices}=b.batch('soft')
  const edges=new Map<string,number>()
  for(let i=0;i<indices.length;i+=3){
    const key=(k:number)=>positions.slice(indices[i+k]*3,indices[i+k]*3+3).map(v=>v.toFixed(6)).join(',')
    for(let j=0;j<3;j++){
      const edge=[key(j),key((j+1)%3)].sort().join('/')
      edges.set(edge,(edges.get(edge)??0)+1)
    }
  }
  assert.ok(edges.size>0)
  for(const n of edges.values())assert.equal(n,2)
  assert.equal(b.batch('metal').indices.length,0)
})

test('the cargo net clears the whole load and returns to all four rails',()=>{
  const b=new Build(),load=new Restraints(b)
  const box=new Box3(new Vector3(-.38,-.281,.01),new Vector3(.26,.35,.395))
  b.box(box.getCenter(new Vector3()).toArray(),box.getSize(new Vector3()).toArray(),0xcccccc)
  const net=new CargoNet(b,load,1,1,.07,0x173c50)
  for(const y of [-.45,-.28,0,.22,.349,.47]){
    net.run([[-.5,y],[0,y],[.5,y]],.003)
    net.run([[y,-.5],[y,0],[y,.5]],.003)
    for(const side of [-.5,.5]){
      for(const [x,z] of [[side,y],[y,side]]){
        assert.ok(new Vector3(...net.at(x,z)).distanceTo(new Vector3(x,z,.07))<1e-6)
      }
    }
  }
  const {indices,positions}=b.batch('soft')
  const tri=new Triangle()
  assert.ok(indices.length)
  for(let i=0;i<indices.length;i+=3){
    for(const [j,p] of [tri.a,tri.b,tri.c].entries())p.fromArray(positions,3*indices[i+j])
    assert.ok(tri.getArea()>1e-10)
    assert.ok(!tri.intersectsBox(box))
  }
})
