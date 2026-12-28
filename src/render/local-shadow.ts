import {
  BackSide, BoxGeometry, CapsuleGeometry, DoubleSide, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshDepthMaterial,
  MeshStandardMaterial, Quaternion, ShaderChunk, SkinnedMesh, SphereGeometry, Vector2, Vector3, type Camera,
  type DirectionalLight, type Material, type Object3D, type Scene, type SpotLight, type Texture, type WebGLRenderer,
} from 'three'
import {comparisonTarget,ShadowHistory,ShadowPose,ShadowView,tiles,tileScale,tileStep} from './shadow-view'
import {HelmetShadow} from './helmet-shadow'
import {StationLight} from './station-light'
import {WorkLights,workSamples} from './work-lights'
import {discPhysical,SolarDisc} from './solar-disc'
import {eyeTone} from './eye-response'
import workLight from './work-light.glsl?raw'
import fragment from './shadows.glsl?raw'
import earthLight from './earth-light.glsl?raw'

// The exterior has one Three spotlight, the suit. Evaluate its BRDF
// from both sides of the visor on Ultra. Skip the loop when switched off.
const spotLoop=/SpotLight spotLight;[\s\S]*?#pragma unroll_loop_end/
if(!spotLoop.test(ShaderChunk.lights_fragment_begin))throw Error('Missing helmet light stage')

// At a crease, the centre of a partially covered pixel can be well
// beyond the triangle. Interpolate its Sun projection at a covered
// location so the next fold cannot shadow the extrapolated receiver.
const shadowInputs=(chunk:string)=>chunk.replace('varying vec4 vDirectionalShadowCoord',
  'centroid varying vec3 vShadowPoint;\ncentroid varying vec4 vDirectionalShadowCoord')
const vertexInputs=shadowInputs(ShaderChunk.shadowmap_pars_vertex)+`
#if defined(SOLAR_DISC) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform mat4 uPreviousFromWorld;
  centroid varying vec3 vPreviousShadow;
#endif
`
const fragmentInputs=shadowInputs(ShaderChunk.shadowmap_pars_fragment)

// Leave the built-in light evaluation and BRDF intact. Ground the bias
// on the receiver's actual triangle, including double-sided blankets.
const receivers=ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/,
  'stationVisibility(directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz, directionalLightShadow.shadowMapSize)',
).replace(spotLoop,`
  SpotLight beam=spotLights[0];
  if(beam.color.g>0.){
    int beams=1;
    #if defined(SOLAR_DISC) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      beams=max(1,uLampCount);
    #endif
    for(int i=0;i<beams;i++){
      #if defined(SOLAR_DISC) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        if(beams==2)beam.position=uLampOrigin[i];
      #endif
      getSpotLightInfo(beam,geometryPosition,directLight);
      // Soften the inverse square falloff within reach of the lenses.
      // The single virtual lamp sits farther forward above the visor.
      vec3 delta=beam.position-geometryPosition;
      float r2=dot(delta,delta);
      directLight.color*=beams==2?.5*r2/(r2+.05):r2/(r2+.22);
      // The two spot axes meet three metres ahead. The bright core
      // spans about 46 cm there. Keep some spill outside that cone.
      vec3 axis=normalize(beam.direction+(beam.position-spotLights[0].position)/3.);
      float spot=smoothstep(.977,.997,dot(axis,directLight.direction));
      directLight.color*=mix(1.,.17+9.2*spot,uLampFocus);
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        directLight.color*=lampVisibility(i);
      #endif
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    }
  }
`)
// The same stage without the lookup table. See solar-disc.ts.
const discReceivers=receivers.replace(
  /textureLod\( dfgLUT, vec2\( (\S+), (\S+) \), 0\.0 \)\.rg/,'surfaceEnergy($1,$2)')
if(discReceivers.includes('dfgLUT'))throw Error('Missing multiscatter lookup')
const forward=new Vector3(),pivot=new Vector3()
// An older or unavailable articulated suit falls back to independent
// gloves. Only that fallback needs a simplified shadow around the eyes.
function silhouette(mat:Material){
  const body=new Group()
  const add=(mesh:Mesh,x:number,y:number,z:number)=>{
    mesh.position.set(x,y,z)
    body.add(mesh)
    return mesh
  }
  const helmet=add(new Mesh(new SphereGeometry(.19,32,16),mat),0,-.032,.062)
  helmet.scale.set(1.02,1.11,1.066)
  add(new Mesh(new BoxGeometry(.32,.095,.23),mat),0,.123,.105)
  add(new Mesh(new CapsuleGeometry(.208,.305,6,18),mat),0,-.42,.093).scale.x=1.152
  add(new Mesh(new BoxGeometry(.3,.188,.183),mat),0,-.32,-.134)
  add(new Mesh(new BoxGeometry(.51,.704,.28),mat),0,-.41,.357)
  for(const side of [-1,1]){
    add(new Mesh(new CapsuleGeometry(.123,.234,5,14),mat),side*.283,-.362,.081).rotation.z=side*.41
    add(new Mesh(new CapsuleGeometry(.122,.58,6,16),mat),side*.149,-1.08,.086).rotation.z=side*.065
    add(new Mesh(new CapsuleGeometry(.12,.175,6,16),mat),side*.18,-1.419,-.004).rotation.x=Math.PI*.5
  }
  body.visible=false
  return body
}

export class LocalShadow {
  readonly monitor={value:false}
  readonly crew=new Group()
  readonly posture=new Quaternion()
  readonly earthGain={value:1}
  readonly shadows={value:0}
  readonly bounced=new StationLight()
  readonly work=new WorkLights()
  readonly disc:SolarDisc
  private depth=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  private body=silhouette(this.depth)
  // Nested maps of the fixed station around the observer, finest first.
  private station:ShadowView[]
  private global=new ShadowHistory()
  private oldLocalFromEye={value:Array.from({length:tiles},()=>new Matrix4())}
  private paired=false
  private now=0
  private when=0
  private stale:boolean[]=Array(tiles).fill(true)
  private near={fromEye:{value:Array.from({length:tiles},()=>new Matrix4())},center:{value:Array.from({length:tiles},()=>new Vector3())}}
  private walker:ShadowView
  readonly helmet:HelmetShadow
  private slope={value:new Vector3()}
  private hullSlope={value:new Vector2()}
  private amount={value:0}
  private walkerAmount={value:0}
  private custom:{mesh:Mesh;original:Material|Material[]}[]=[]
  private prepared=new WeakSet<Material>()
  private moving:ShadowPose[]=[]
  private partial=false

  constructor(private renderer:WebGLRenderer,private scene:Scene,private assembly:Group,
    lamp:SpotLight,private limited:boolean,private lighting:Texture,private sun:DirectionalLight) {
    const size=Math.min(limited?1536:2048,Math.floor((renderer.capabilities?.maxTextureSize??16384)/tiles))
    const shared=comparisonTarget()
    this.station=tileScale.map((scale,i)=>new ShadowView(3.28/scale,size,shared,i,tiles))
    this.walker=new ShadowView(1.66,limited?768:1536)
    this.walker.lens.layers.enable(1)
    this.helmet=new HelmetShadow(lamp,limited)
    const close=this.station[0].lens,global=sun.shadow.camera
    this.disc=new SolarDisc(sun,2*close.right,this.walker.lens)
    // Limit extrapolation at a near-tangent fold to eight texels of
    // travel along the light ray per texel across the receiving face.
    this.hullSlope.value.set((global.right-global.left)/(global.far-global.near),
      (close.right-close.left)/(close.far-close.near)).multiplyScalar(8)
    // Convert a shadow texel into normalized depth for each projection.
    const sunLens=this.walker.lens,{near,far}=this.helmet.lens
    this.slope.value.set((sunLens.right-sunLens.left)/(sunLens.far-sunLens.near),
      2*Math.tan(lamp.angle),far/(far-near))
    const targets=[shared,this.walker.target,this.helmet.target]
    const initialize=()=>{for(const target of targets)renderer.initRenderTarget(target)}
    initialize()
    // These depth textures are bound even before their first shadow pass.
    // Unregister the old framebuffer while its context is lost, then bind
    // the placeholder at its real size before any shader can sample it.
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      for(const target of targets)target.dispose()
      for(const view of this.station)view.reset()
      this.global.reset()
      this.disc.reset()
    })
    renderer.domElement.addEventListener('webglcontextrestored',initialize)
    this.crew.add(this.body)
    scene.add(this.crew)
  }
  private sunDepth=new Map<number,MeshDepthMaterial>()
  /** Stand-ins for the parts under `root`, wearing the material of a depth
   * pass: this class's own, or with `sun` the renderer's shadow map. Those
   * passes never draw a part's own material, so linking the visible
   * programs leaves theirs to the first frame near the station or the
   * first step outside, where each one stops the picture. One stand-in is
   * enough for each combination of skinning, instancing and morph targets. */
  proxies(root:Object3D,sun=false){
    const group=new Group(),seen=new Set<string>()
    root.traverse(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material)||!o.geometry.attributes.position||sun&&!o.castShadow)return
      const source=o.material as Material
      let depth:Material|undefined=o.customDepthMaterial
      if(!depth&&sun){
        const side=source.shadowSide??(source.side===DoubleSide?DoubleSide:source.side===BackSide?FrontSide:BackSide)
        depth=this.sunDepth.get(side)
        if(!depth)this.sunDepth.set(side,depth=new MeshDepthMaterial({side}))
      }
      depth??=this.depth
      const morph=o.geometry.morphAttributes
      const kind=o instanceof SkinnedMesh?'skinned':o instanceof InstancedMesh?'instanced'+(o.instanceColor?' colour':''):'mesh'
      const key=kind+'/'+Object.keys(morph).map(name=>name+morph[name].length).join()+'/'+depth.uuid
      if(seen.has(key))return
      seen.add(key)
      try{
        const proxy=o.clone(false) as Mesh
        proxy.material=depth
        proxy.customDepthMaterial=undefined
        group.add(proxy)
      }catch{/* A part that cannot be copied keeps its first-use link. */}
    })
    return group
  }
  cast(mesh:Mesh,depth:MeshDepthMaterial){
    depth.allowOverride=false
    mesh.customDepthMaterial=depth
    this.custom.push({mesh,original:mesh.material})
  }
  // Materials are shared by many wings and sometimes by fixed hardware
  // as well. Give each rigid section its own transform uniforms while
  // sharing the shader programs, textures and geometry.
  follow(joints:Object3D[],arm=false){
    const roots=new Set(joints)
    for(const joint of joints){
      const pose=new ShadowPose(joint,arm)
      const materials=new Map<MeshStandardMaterial,MeshStandardMaterial>()
      const attach=(o:Object3D)=>{
        if(o!==joint&&roots.has(o))return
        if(!arm&&o instanceof Mesh&&o.castShadow){
          // On an arm-only refresh the other moving assemblies must cast
          // exactly where they were in the last full map, even inside the
          // scissor. Their receivers use this same transform below.
          const before=o.onBeforeShadow
          o.onBeforeShadow=(renderer,object,camera,light,g,m,group)=>{
            before.call(o,renderer,object,camera,light,g,m,group)
            if(this.partial)o.modelViewMatrix.multiplyMatrices(light.matrixWorldInverse,pose.toCast.value).multiply(o.matrixWorld)
          }
        }
        if(o instanceof Mesh&&o.receiveShadow&&this.prepared.has(o.material)){
          const source:MeshStandardMaterial=o.material
          let copy=materials.get(source)
          if(!copy){
            copy=source.clone()
            copy.customProgramCacheKey=()=>source.customProgramCacheKey()+' moving caster'
            this.disc.variant.add(copy)
            copy.onBeforeCompile=(shader,renderer)=>{
              source.onBeforeCompile(shader,renderer)
              shader.uniforms.uToCast=pose.toCast
              shader.uniforms.uLocalFromEye=pose.localFromEye
              shader.uniforms.uPreviousFromWorld=pose.previousFromWorld
              shader.uniforms.uOldLocalFromEye=pose.oldLocalFromEye
              shader.vertexShader='uniform mat4 uToCast;\n'+shader.vertexShader.replace(
                '#include <shadowmap_vertex>',`
                  #include <shadowmap_vertex>
                  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
                    vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(uToCast*worldPosition);
                  #endif
                `)
            }
            materials.set(source,copy)
          }
          o.material=copy
        }
        for(const child of o.children)attach(child)
      }
      attach(joint)
      this.moving.push(pose)
    }
  }
  // The highest preset is only available on devices with room for an
  // 8192-pixel texture. The other presets keep their single-row maps.
  begin(now:number,when:number){
    this.now=now
    this.when=when
    const {shadow}=this.sun
    const paired=this.disc.variant.on&&!this.limited
    if(paired!==this.paired){
      this.paired=paired
      shadow.getFrameExtents().y=paired?2:1
      shadow.getViewport(0).y=0
      shadow.needsUpdate=true
      this.global.reset()
      for(const view of this.station)view.reset()
    }
    if(paired){
      this.global.advance(now,when)
      for(const view of this.station)view.history.advance(now,when)
    }
  }
  track(camera:Camera,casting:boolean,partial=false,complete=true){
    this.partial=partial
    if(partial)this.stale.fill(true)
    const {shadow}=this.sun
    if(this.paired){
      if(casting){
        if(partial)this.global.settle()
        else if(!complete)this.global.reset()
        else this.global.capture(shadow.matrix,this.now,this.when,!!shadow.map&&
          forward.setFromMatrixColumn(shadow.camera.matrixWorld,2).dot(this.sun.position)>.999998*this.sun.position.length())
        shadow.getViewport(0).y=this.global.state.x
      }
    }
    for(const pose of this.moving)pose.view(camera,casting&&(!partial||pose.arm),this.amount.value>0,this.paired?this.global:undefined)
  }
  receive(m:MeshStandardMaterial,layer:'station'|'suit'='station') {
    if(this.prepared.has(m))return
    this.prepared.add(m)
    const prepare=m.onBeforeCompile
    const key=m.customProgramCacheKey()
    const {disc}=this
    disc.variant.add(m)
    m.customProgramCacheKey=()=>key+' exterior shadow '+layer+(disc.variant.on?' solar disc':'')
    m.onBeforeCompile=(shader,renderer)=>{
      // Three passes material.defines by reference after computing the
      // program key. Keep receiver and hardware defines local to this
      // shader so the next window or camera pass can reuse the same key.
      shader.defines={...shader.defines}
      prepare.call(m,shader,renderer)
      if(layer==='suit')shader.defines!.EVA_RECEIVER=1
      shader.defines!.LOCAL_TILES=tiles
      shader.defines!.FINE_SHADOWS=this.limited?'false':'true'
      shader.defines!.LOCAL_STEP=tileStep.toFixed(2)
      shader.defines!.WORK_SAMPLES=workSamples
      Object.assign(shader.uniforms,{
        uEyeShadows:this.shadows,uEarthGain:this.earthGain,uEarthLight:{value:this.lighting},
        ...this.bounced.uniforms,
        uWorkPower:this.work.power,uWorkDepth:this.work.depth,uWorkOrigin:this.work.origins,uWorkBasis:this.work.bases,
        uWorkBounds:this.work.bounds,
        uWorkDiscs:this.work.discs,uWorkCenter:this.work.center,uWorkParts:this.work.parts,uWorkCount:this.work.count,
        uLocalAmount:this.amount,uLocalFromEye:this.near.fromEye,uLocalCenter:this.near.center,
        uSunHistory:{value:this.global.state},uLocalHistory:{value:this.station.map(view=>view.history.state)},
        uPreviousFromWorld:{value:this.global.previous},uOldLocalFromEye:this.oldLocalFromEye,
        uLocalDepth:{value:this.station[0].target.depthTexture},
        uWalkerAmount:this.walkerAmount,uWalkerFromEye:this.walker.fromEye,
        uSuitSlope:this.slope,uHullSlope:this.hullSlope,
        uWalkerDepth:{value:this.walker.target.depthTexture},
        uBlockers:disc.blockers,uDiscSpread:disc.spread,uDiscShape:disc.shape,
        ...this.helmet.uniforms,
      })
      if(disc.variant.on){
        shader.defines!.SOLAR_DISC=1
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',discPhysical)
      }
      // A wrist mirror can reflect the wearer's sleeve and instrumentation
      // as well as station hardware. Apply the eye response only once.
      shader.uniforms.uLinearFeed=this.monitor
      shader.fragmentShader='uniform bool uLinearFeed;\n'+shader.fragmentShader
        .replace('#include <tonemapping_fragment>', 'if(uLinearFeed)return;\n#include <tonemapping_fragment>')
      // Windows and array glass already resolve the full-resolution disc.
      const mirror=shader.uniforms.uEarthshine||shader.uniforms.uOrbitalDisc
      shader.vertexShader=shader.vertexShader
        .replace('#include <shadowmap_pars_vertex>',vertexInputs)
        .replace('#include <shadowmap_vertex>',`
          #include <shadowmap_vertex>
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vShadowPoint=mvPosition.xyz;
            #ifdef SOLAR_DISC
              vPreviousShadow=(uPreviousFromWorld*worldPosition).xyz;
            #endif
          #endif
        `)
      shader.fragmentShader='uniform float uEyeShadows;\n'+shader.fragmentShader
        .replace('#include <tonemapping_fragment>',eyeTone)
        .replace('#include <shadowmap_pars_fragment>',fragmentInputs+'\n'+fragment+earthLight+workLight)
        .replace('#include <lights_fragment_begin>',(disc.variant.on?discReceivers:receivers)+`
          if(uWorkPower>0.&&workLight(geometryPosition,geometryNormal,directLight)){
            RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
          }
        `)
        .replace('#include <lights_fragment_maps>',`
          // Replace the generic environment with the actual Earth and
          // the light reflected from fixed modules at this position.
          vec3 toEarth=transformDirectionByInverseViewMatrix(geometryNormal,viewMatrix);
          vec3 pStation=cameraPosition+geometryPosition*mat3(viewMatrix);
          vec3 planetRay=reflect(-geometryViewDir,geometryNormal);
          planetRay=normalize(mix(planetRay,geometryNormal,material.roughness*material.roughness));
          planetRay=transformDirectionByInverseViewMatrix(planetRay,viewMatrix);
          StationLight sampleLight=nearbyLight(pStation,toEarth,planetRay);
          irradiance+=sampleLight.diffuse+groundIrradiance(toEarth)*sampleLight.sky.x;
          radiance+=sampleLight.specular;
          if(uWorkPower>0.)workBounce(pStation,toEarth,planetRay,irradiance,radiance);
          ${mirror?'':`
            radiance+=groundRadiance(planetRay,material.roughness)*sampleLight.sky.y;
          `}
        `)
    }
  }
  reset(){
    this.amount.value=this.walkerAmount.value=0
    this.helmet.count.value=0
    for(const view of this.station)view.reset()
  }
  // A shutter or an array can move on every frame. Spread the three maps
  // over as many frames, unless one is missing or lags behind its blend.
  private due(center:Vector3,light:Vector3,changed:boolean){
    const {stale,station}=this
    if(changed)stale.fill(true)
    const lag=station.map(view=>view.lag(center,light))
    const due=lag.map(value=>value>1.6)
    if(!due.includes(true)){
      const next=lag.findIndex((value,i)=>value>1||stale[i])
      if(next>=0)due[next]=true
    }
    return due
  }
  private draw(lens:Camera,target:ShadowView['target']){
    this.renderer.setRenderTarget(target)
    this.renderer.clear(false,true,false)
    this.renderer.render(this.scene,lens)
  }
  update(camera:Camera,sun:DirectionalLight,active:boolean,avatar:boolean,riding=false,focus?:Vector3,detailed=true){
    if(!active){this.reset();return}
    const {renderer,scene,station,walker,assembly,crew,helmet}=this
    const center=focus??camera.position
    forward.copy(sun.position).normalize()
    this.amount.value=MathUtils.smoothstep(sun.intensity,.018,.107)
    this.walkerAmount.value=detailed&&(avatar||focus)?this.amount.value:0
    const beams=helmet.select(detailed,this.disc.variant.on)
    // Without sunlight the maps may be out of date by the next sunrise.
    if(!this.amount.value)this.stale.fill(true)
    const due=this.amount.value?this.due(center,forward,sun.shadow.needsUpdate):[]
    const refresh=due.includes(true)
    if(refresh||this.walkerAmount.value||beams){
      const oldTarget=renderer.getRenderTarget(),oldOverride=scene.overrideMaterial
      const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
      const shadow=renderer.shadowMap.enabled,visible=assembly.visible
      try{
        renderer.shadowMap.enabled=false
        scene.overrideMaterial=this.depth
        for(const {mesh} of this.custom)mesh.material=mesh.customDepthMaterial!
        if(refresh){
          crew.visible=false
          for(const [i,view] of station.entries())if(due[i]){
            if(this.paired)view.history.capture(view.fromWorld,this.now,this.when,view.lag(center,forward)<2.5)
            view.project(center,forward,this.paired)
            for(const pose of this.moving)pose.captureLocal(view,i)
            this.draw(view.lens,view.bind())
            this.stale[i]=false
          }
          crew.visible=true
        }
        if(this.walkerAmount.value){
          assembly.visible=false
          this.body.visible=avatar
          this.body.children.forEach((part,i)=>part.visible=i<5||!riding)
          this.body.position.copy(center)
          this.body.quaternion.copy(this.posture)
          if(focus)pivot.copy(focus)
          else pivot.set(0,-.61,.083).applyQuaternion(this.posture).add(center)
          walker.project(pivot,forward)
          this.draw(walker.lens,walker.target)
          assembly.visible=visible
          this.body.visible=false
        }
        if(beams)helmet.capture((lens,target)=>this.draw(lens,target))
      }finally{
        renderer.setRenderTarget(oldTarget,face,level)
        renderer.shadowMap.enabled=shadow
        this.body.visible=false
        assembly.visible=visible
        crew.visible=true
        for(const {mesh,original} of this.custom)mesh.material=original
        scene.overrideMaterial=oldOverride
      }
    }
    if(this.amount.value)for(const view of station)view.follow(center)
    this.view(camera)
  }
  view(camera:Camera){
    for(const [i,view] of this.station.entries()){
      view.view(camera)
      this.near.fromEye.value[i].copy(view.fromEye.value)
      if(view.history.state.y)this.oldLocalFromEye.value[i].multiplyMatrices(view.history.previous,camera.matrixWorld)
      this.near.center.value[i].copy(view.blendCenter.value)
    }
    this.walker.view(camera)
    this.helmet.view(camera)
  }
}
