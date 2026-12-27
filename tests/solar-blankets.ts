import assert from 'node:assert/strict'
import {DoubleSide,Group,Matrix4,Mesh,PerspectiveCamera,Raycaster,Vector2,Vector3,type Intersection,type Object3D} from 'three'
import {bay,bays,faceHalf,guideOutlet,tensionEdge} from '../src/station/mast-layout'
import {evaClearance,requiresSupport} from '../src/flight/collision'
import type {Pilot} from '../src/flight/pilot'
import {Tether} from '../src/flight/tether'
import {sections} from '../src/station/rail-section'
import {identify} from '../src/station/components'
import {Overview} from '../src/flight/overview'
import type {Controls} from '../src/flight/controls'
import type {Inspection} from '../src/flight/inspection'
import {Orbit} from '../src/orbit'

// The travelling plate is shared by eight wings. Test its alignment
// against two independent sets of measurements in the reference pose.
export function checkBlanketBox(group:Group){
  let mast:Object3D|undefined,lid:Object3D|undefined
  group.traverse(o=>{
    if(o.userData.part==='FAST mast')mast=o.parent!
    if(o.userData.part==='Blanket lid')lid=o
  })
  assert.ok(mast&&lid)
  const ray=new Raycaster()
  const axis=new Vector3(1,0,0).transformDirection(mast.matrixWorld)
  for(const y of [-faceHalf,faceHalf])for(const z of [-faceHalf,faceHalf]){
    const p=new Vector3(bay*bays-.1,y,z).applyMatrix4(mast.matrixWorld)
    ray.set(p,axis)
    const hit:Intersection|undefined=ray.intersectObject(lid,true)[0]
    assert.ok(hit&&Math.abs(hit.distance-.079)<.001,group.name+' mast socket')
  }
  const source=group.children.find(o=>o.userData.joint===group.name)!
  const spans=(source.userData.spans as number[][]).filter(s=>Math.abs(s[0])>33000)
  assert.equal(spans.length,9)
  axis.negate()
  for(const mm of spans){
    const a=new Vector3().fromArray(mm).multiplyScalar(.001)
    const b=new Vector3().fromArray(mm,3).multiplyScalar(.001)
    const extra=.02/a.distanceTo(b)
    for(const t of [-extra,0,.5,1,1+extra]){
      ray.set(a.clone().lerp(b,t),axis)
      const hit:Intersection|undefined=ray.intersectObject(lid,true)[0]
      assert.ok(hit&&hit.distance>.048&&hit.distance<.091,group.name+' rail backing')
      assert.equal(identify({mesh:hit.object as Mesh,point:hit.point,normal:axis}).name,
        group.name.slice(-2)+' solar wing')
    }
  }
}

// Each strip has three shallow channels across its width. Check their
// crests against the local chord rather than the mean plane of a wing.
export function checkRollout(mesh:Mesh,group:Group){
  const {position,uv,normal}=mesh.geometry.attributes
  const frame=new Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld)
  const along=Math.sign(group.position.x),front=-Math.sign(group.position.z)
  const n=new Vector3(-along*Math.sin(Math.PI/18),0,front*Math.cos(Math.PI/18))
  assert.equal(mesh.geometry.index!.count/3,2*2*32*12)
  const sides=[new Map<number,Vector3>(),new Map<number,Vector3>()]
  for(let k=0;k<position.count;k++){
    const p=new Vector3().fromBufferAttribute(position,k).applyMatrix4(frame)
    const axis=new Vector3().fromBufferAttribute(normal,k).transformDirection(frame)
    assert.ok(axis.angleTo(n)<2.5*Math.PI/180)
    const i=Math.round(32*uv.getX(k)),j=Math.round(12*uv.getY(k))
    sides[Number(p.y>0)].set(i*13+j,p)
  }
  for(const rows of sides){
    assert.equal(rows.size,33*13)
    const point=(i:number,j:number)=>rows.get(i*13+j)!
    assert.ok(Math.abs(point(32,0).distanceTo(point(0,0))-18.677)<.003)
    for(let i=0;i<=32;i++){
      assert.ok(Math.abs(point(i,12).y-point(i,0).y-2.2165)<.003)
      for(const j of [0,4,8]){
        const chord=point(i,j).clone().lerp(point(i,j+4),.5)
        const h=point(i,j+2).clone().sub(chord).dot(n)
        if(i===0||i===32)assert.ok(Math.abs(h)<.001)
        else assert.ok(h>.003&&h<.013,group.name+' channel rise '+h)
      }
    }
  }
  const mid=(sides[0].get(12)!.y+sides[1].get(0)!.y)*.5
  const frameParts=mesh.parent!.children.find(o=>o instanceof Mesh&&o.material.name==='IROSA')
  assert.ok(frameParts instanceof Mesh)
  const deployed=new Vector3(along*Math.cos(Math.PI/18),0,front*Math.sin(Math.PI/18))
  checkDrumBands(frameParts,group,mid,deployed,n)
  checkRollers(frameParts,group)
}

// Project from inside each spring tube to the inner edge of the four
// guide wheels. The mechanism and the tube are quantized independently
// and loaded from separate files, then mounted on the same gimbal.
function checkRollers(hardware:Mesh,group:Group){
  let arms:Mesh|undefined
  group.traverse(o=>{if(o instanceof Mesh&&o.userData.part==='Roll-out drum')arms=o})
  assert.ok(arms instanceof Mesh&&arms.parent)
  const frame=arms.parent.matrixWorld
  const axis=new Vector3(0,0,-1).transformDirection(frame)
  const ray=new Raycaster()
  assert.ok(!Array.isArray(hardware.material))
  const side=hardware.material.side
  hardware.material.side=DoubleSide
  for(const s of [-1,1])for(const [x,w] of [[-.034,.053],[-.414,.041]])for(const k of [-1,1]){
    const p=new Vector3(19+x,s*(2.7082+k*(w-.0068)),-.2223).applyMatrix4(frame)
    ray.set(p,axis)
    const wheel:Intersection|undefined=ray.intersectObject(arms)[0]
    const tube:Intersection|undefined=ray.intersectObject(hardware)[0]
    assert.ok(wheel&&tube&&wheel.distance>.074&&wheel.distance<.083)
    const gap:number=wheel.distance-tube.distance
    assert.ok(gap<.00025&&gap>-.0016,group.name+' roller contact '+gap)
    assert.equal(identify({mesh:arms,point:wheel.point,normal:axis}).name,
      group.name.slice(-2)+' roll-out array')
  }
  hardware.material.side=side
}

// Measure the tabs where they disappear under the drum. Neither the
// mast axis nor the station centreline bisects the two deployed sheets.
function checkDrumBands(mesh:Mesh,group:Group,mid:number,deployed:Vector3,n:Vector3){
  const {position,uv}=mesh.geometry.attributes
  const matrix=new Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld)
  const p=new Vector3()
  for(const side of [-1,1]){
    const ends:number[]=[]
    let from=Infinity,to=-Infinity,u0=0,u1=0,axisX=0,axisZ=0,count=0
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      if(u>.53||v<.35||v>.52)continue
      p.fromBufferAttribute(position,i).applyMatrix4(matrix)
      const y=side*(p.y-mid)
      if(y<0)continue
      if(y<from){from=y;u0=u}
      if(y>to){to=y;u1=u}
      // The seam at angle zero has two copies.
      if(v<.507){
        axisX+=p.dot(deployed)
        axisZ+=p.dot(n)
        count++
      }
    }
    assert.ok(Math.abs(to-from-2.359)<.002)
    axisX/=count
    axisZ/=count
    for(let i=0;i<position.count;i++){
      if(Math.abs(uv.getX(i)-.811)>.001)continue
      p.fromBufferAttribute(position,i).applyMatrix4(matrix)
      if(Math.abs(p.dot(deployed)-axisX+.011)>.0015||Math.abs(p.dot(n)-axisZ+.127)>.0015)continue
      if(side*(p.y-mid)>0)ends.push(side*(p.y-mid))
    }
    assert.equal(ends.length,36)
    ends.sort((a,b)=>a-b)
    for(let j=0;j<18;j++){
      const y=.5*(ends[2*j]+ends[2*j+1])
      const u=u0+(u1-u0)*(y-from)/(to-from)
      const band=(.51-u)*18.36/.49-.957
      assert.ok(Math.abs(band-j)*.1285<.0012,group.name+' drum misregistered at strap '+j)
    }
  }
}

// Approach each bar in the plane normal to its shaft. Several are
// inside the triangle between the mast canister and the two struts.
export function checkRolloutHolds(group:Group,pilot:Pilot){
  const source=group.children.find(o=>o.userData.joint===group.name)!
  const spans=(source.userData.spans as number[][]).slice(-14)
  const {hull,handrails}=pilot,line=new Tether(hull,handrails)
  let pairs=0
  for(const mm of spans){
    const point=(i:number)=>new Vector3().fromArray(mm,i).multiplyScalar(.001)
      .sub(group.position).applyMatrix4(group.matrixWorld)
    const a=point(0),b=point(3),axis=b.clone().sub(a).normalize()
    const mid=a.clone().lerp(b,.5),wide=sections.get(mm)!.wide.clone().transformDirection(group.matrixWorld)
    let reached=false
    for(let i=0;i<36&&!reached;i++){
      const look=wide.clone().applyAxisAngle(axis,i*Math.PI/18)
      const eye=mid.clone().addScaledVector(look,-.66)
      if(hull.near(eye,evaClearance+.006))continue
      const up=look.clone().cross(axis)
      const attitude=pilot.attitude.clone().setFromRotationMatrix(new Matrix4().lookAt(eye,mid,up))
      const grip=handrails.pick(eye,look,attitude,hull)
      if(!grip?.fit||grip.point.distanceTo(mid)>.001)continue
      const palms=(grip.twoHands?[-1,1]:[grip.side]).map(s=>grip.hand(s,new Vector3()))
      if(palms.some(p=>hull.obstruction(p.clone().addScaledVector(look,.026),p.clone().addScaledVector(look,.06),.006)))continue
      const hit=hull.contact(eye,look,.67)
      if(!hit||Array.isArray(hit.mesh.material)||hit.mesh.material.name!=='EVA handrail')continue
      assert.equal(identify(hit).name,group.name.slice(-2)+' roll-out array')
      line.attach(eye,hit.point,hit)
      assert.ok(line.onRail&&line.anchor.distanceTo(mid)<.0016&&Math.abs(line.bar.dot(axis))>.999)
      assert.equal(grip.twoHands,a.distanceTo(b)>.4)
      if(grip.twoHands){
        assert.ok(grip.clearForHook(line.anchor))
        pairs++
      }
      reached=true
    }
    assert.ok(reached,group.name+' blocked handhold '+mm)
  }
  assert.equal(pairs,2)
}

// Use the packed vertices for these checks. A retainer that straddles
// a fold or turns over during compression will also be wrong in EVA.
export function checkAccordion(mesh:Mesh,group:Group){
  const {position,uv}=mesh.geometry.attributes
  const frame=new Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld)
  const points=Array.from({length:position.count},(_,i)=>
    new Vector3().fromBufferAttribute(position,i).applyMatrix4(frame))
  const front=-Math.sign(group.position.z)
  let base:Object3D|undefined
  group.traverse(o=>{if(o.userData.part==='Blanket base')base=o})
  assert.ok(base)
  // Probe both faces of the clamped edge. Check the free run behind
  // the bar right up to the outlet, in the packed, canted assembly.
  const probe=new Raycaster(),normal=new Vector3(0,0,front).transformDirection(group.matrixWorld)
  let seats=0,channels=0
  for(const [i,p] of points.entries()){
    if(uv.getX(i)>.00001)continue
    const anchor=p.clone().applyMatrix4(group.matrixWorld)
    for(const s of [-1,1]){
      probe.set(anchor.clone().addScaledVector(normal,s*.03),normal.clone().multiplyScalar(-s))
      const hit:Intersection|undefined=probe.intersectObject(base,true)[0]
      assert.ok(hit&&hit.distance<.03,group.name+' loose end '+p.y)
    }
    seats++
    if(![45,500,955].includes(Math.round(uv.getY(i)*1000)))continue
    const outlet=p.clone()
    outlet.x-=Math.sign(p.x)*(tensionEdge-guideOutlet)
    outlet.z=front*.062
    outlet.applyMatrix4(group.matrixWorld)
    anchor.addScaledVector(normal,-.015)
    probe.set(anchor,outlet.clone().sub(anchor).normalize())
    const hit:Intersection|undefined=probe.intersectObject(base,true)[0]
    assert.ok(hit&&Math.abs(hit.distance-.449)<.01,group.name+' guide channel '+p.y+' length '+hit?.distance)
    channels++
  }
  assert.ok(seats>=22)
  assert.equal(channels,6)
  const indices=mesh.geometry.index!
  for(let i=0;i<indices.count;i+=3){
    const a=points[indices.getX(i)],b=points[indices.getX(i+1)],c=points[indices.getX(i+2)]
    assert.ok(((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))*front>.0007)
  }
  for(const side of [-1,1]){
    const tabs=new Set<number>(),folds=new Map<number,Vector3>()
    for(const [i,p] of points.entries()){
      if(Math.sign(p.y)!==side)continue
      const u=uv.getX(i)*84,v=uv.getY(i)
      if(Math.abs(v-.5)<.0001)folds.set(Math.round(u),p)
      if(v>.004&&v<.996)continue
      assert.ok(side*p.y>5.5&&Math.abs(u%1-.5)<.31)
      tabs.add(Math.floor(u))
    }
    assert.equal(folds.size,85)
    assert.equal(tabs.size,82)
    for(let i=1;i<=82;i++){
      assert.ok(tabs.has(i))
      const pitch=folds.get(i)!.distanceTo(folds.get(i+1)!)
      assert.ok(Math.abs(pitch-.38)<.003)
    }
  }
  let clips:Mesh|undefined
  group.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Hinge stabilizers')clips=o})
  if(group.name!=='PORT_BETA_ROT_4B'){
    assert.equal(clips,undefined)
    return
  }
  assert.ok(clips&&!Array.isArray(clips.material))
  assert.ok(requiresSupport(clips))
  clips.material.side=DoubleSide
  const ray=new Raycaster(),axis=new Vector3(0,0,-1).transformDirection(group.matrixWorld)
  const across=new Vector3(0,1,0).transformDirection(group.matrixWorld)
  // Use the same ten holes shown on the flight checklist. Probe in
  // physical space to catch swapped faces, shifts during packing and
  // swapping the short and long spans on neighbouring stiffeners.
  for(const [rib,first,last] of [[1,34,39],[2,35,38],[3,34,39],[5,35,38],[6,34,39]]){
    const v=.968-(rib-1)*(.936/5)
    const at=(i:number)=>{
      const p=points.find((p,j)=>p.y<0&&Math.abs(uv.getX(j)*84-i)<.004&&Math.abs(uv.getY(j)-v)<.0001)
      assert.ok(p)
      return p.clone().applyMatrix4(group.matrixWorld)
    }
    for(const panel of [first,last]){
      const p=at(panel).lerp(at(panel+1),panel===first?.802:.198)
      ray.set(p.clone().addScaledVector(axis,-.04),axis)
      const hit:Intersection|undefined=ray.intersectObject(clips,false)[0]
      assert.ok(hit&&hit.distance>.028&&hit.distance<.04,'stiffener '+rib+' panel '+panel)
      assert.equal(identify({mesh:clips,point:p,normal:axis}).name,'4B · STS-120 repair')
      // The post passes through the hole. The strip extending to
      // each side should seat on the face, even at a curled margin.
      for(const y of [-.046,-.032,-.014,.014,.032,.046]){
        ray.set(p.clone().addScaledVector(across,y).addScaledVector(axis,-.04),axis)
        const film=ray.intersectObject(mesh,false)[0]
        const plate:Intersection[]=ray.intersectObject(clips,false)
        assert.ok(film&&plate.length>=2)
        assert.ok(plate[0].distance>film.distance-.012&&plate[1].distance<film.distance,
          'plate penetrates blanket at stiffener '+rib+' panel '+panel+' offset '+y)
      }
    }
  }
}

export function checkRepairView(view:Inspection){
  const orbit=new Orbit().frame(Date.parse('2026-12-24T05:54:00Z'))
  const controls={key:()=>0,sensitivity:1,pan:new Vector2(),look:new Vector2(),zoom:0} as unknown as Controls
  const overview=new Overview(),camera=new PerspectiveCamera(40,1,.021,800)
  overview.followEquipment(view)
  let clips:Mesh|undefined
  view.frame.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Hinge stabilizers')clips=o})
  assert.ok(clips)
  const p=new Vector3(),position=clips.geometry.attributes.position
  for(const aspect of [1.61,.39,1,.76,1.31,.49,2.35]){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    overview.tick(camera,controls,orbit,1/60,true)
    camera.updateMatrixWorld()
    const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(clips.matrixWorld)
    let edge=0
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(m)
      edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
    }
    assert.ok(edge>.5&&edge<.93,'repair at '+aspect+' fills '+edge)
  }
  overview.zoomBy(-.37)
  overview.tick(camera,controls,orbit,1/60,true)
  const eye=camera.position.clone()
  camera.aspect=.49
  overview.tick(camera,controls,orbit,1/60)
  assert.ok(camera.position.distanceTo(eye)<.0001)
}
