import {
  BackSide, BoxGeometry, CapsuleGeometry, DoubleSide, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshDepthMaterial,
  MeshStandardMaterial, PerspectiveCamera, Quaternion, ShaderChunk, SkinnedMesh, SphereGeometry, Vector3, type Camera,
  type DirectionalLight, type Material, type Object3D, type Scene, type SpotLight, type Texture, type WebGLRenderer,
} from 'three'
import {comparisonTarget,ShadowPose,ShadowView,tiles,tileScale,tileStep,toShadow} from './shadow-view'
import {StationLight,gridOrigin,gridScale} from './station-light'
import {WorkLights,workSamples} from './work-lights'
import {discPhysical,SolarDisc} from './solar-disc'
import workLight from './work-light.glsl?raw'
import fragment from './shadows.glsl?raw'
import earthLight from './earth-light.glsl?raw'

// At a crease, the centre of a partially covered pixel can be well
// beyond the triangle. Interpolate its Sun projection at a covered
// location so the next fold cannot shadow the extrapolated receiver.
const shadowInputs=(chunk:string)=>chunk.replace('varying vec4 vDirectionalShadowCoord',
  'centroid varying vec3 vShadowPoint;\ncentroid varying vec4 vDirectionalShadowCoord')
const vertexInputs=shadowInputs(ShaderChunk.shadowmap_pars_vertex)
const fragmentInputs=shadowInputs(ShaderChunk.shadowmap_pars_fragment)

// Leave the built-in light evaluation and BRDF intact. Ground the bias
// on the receiver's actual triangle, including double-sided blankets.
const receivers=ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/,
  'stationVisibility(directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz, directionalLightShadow.shadowMapSize)',
).replace('getSpotLightInfo( spotLight, geometryPosition, directLight );',`
  getSpotLightInfo( spotLight, geometryPosition, directLight );
  // Limit illuminance in the close work area without dimming the far
  // end of the beam. Keep a soft edge even at fingertip distances.
  vec3 toLamp=spotLight.position-geometryPosition;
  float range2=dot(toLamp,toLamp);
  directLight.color*=range2/(range2+10.);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    directLight.color*=lampVisibility();
  #endif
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
  readonly bounced=new StationLight()
  readonly work=new WorkLights()
  readonly disc:SolarDisc
  private depth=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  private body=silhouette(this.depth)
  // Nested maps of the fixed station around the observer, finest first.
  private station:ShadowView[]
  private stale:boolean[]=Array(tiles).fill(true)
  private near={fromEye:{value:Array.from({length:tiles},()=>new Matrix4())},center:{value:Array.from({length:tiles},()=>new Vector3())}}
  private walker:ShadowView
  private beam=comparisonTarget()
  private lampLens:PerspectiveCamera
  private lampWorld=new Matrix4()
  private lampEye={value:new Matrix4()}
  private lampShadow={value:false}
  private slope={value:new Vector3()}
  private amount={value:0}
  private walkerAmount={value:0}
  private custom:{mesh:Mesh;original:Material|Material[]}[]=[]
  private prepared=new WeakSet<Material>()
  private moving:ShadowPose[]=[]
  private partial=false

  constructor(private renderer:WebGLRenderer,private scene:Scene,private assembly:Group,
    private lamp:SpotLight,private limited:boolean,private lighting:Texture,sun:DirectionalLight) {
    const size=Math.min(limited?1536:2048,Math.floor((renderer.capabilities?.maxTextureSize??16384)/tiles))
    const shared=comparisonTarget()
    this.station=tileScale.map((scale,i)=>new ShadowView(3.28/scale,size,shared,i,tiles))
    this.walker=new ShadowView(1.66,limited?768:1536)
    this.walker.lens.layers.enable(1)
    this.lampLens=new PerspectiveCamera(MathUtils.radToDeg(lamp.angle)*2,1,.067,26)
    this.disc=new SolarDisc(sun,2*this.station[0].lens.right)
    // Convert a shadow texel into normalized depth for each projection.
    const sunLens=this.walker.lens,{near,far}=this.lampLens
    this.slope.value.set((sunLens.right-sunLens.left)/(sunLens.far-sunLens.near),
      2*Math.tan(lamp.angle),far/(far-near))
    const targets=[shared,this.walker.target,this.beam]
    const initialize=()=>{for(const target of targets)renderer.initRenderTarget(target)}
    initialize()
    // These depth textures are bound even before their first shadow pass.
    // Unregister the old framebuffer while its context is lost, then bind
    // the placeholder at its real size before any shader can sample it.
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      for(const target of targets)target.dispose()
      for(const view of this.station)view.reset()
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
  track(camera:Camera,casting:boolean,partial=false){
    this.partial=partial
    if(partial)this.stale.fill(true)
    for(const pose of this.moving)pose.view(camera,casting&&(!partial||pose.arm),this.amount.value>0)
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
        uEarthGain:this.earthGain,uEarthLight:{value:this.lighting},
        uStationLight:this.bounced.map,uProbeOrigin:{value:gridOrigin},uProbeScale:{value:gridScale},
        uWorkPower:this.work.power,uWorkDepth:this.work.depth,uWorkOrigin:this.work.origins,uWorkBasis:this.work.bases,
        uWorkDiscs:this.work.discs,uWorkCenter:this.work.center,uWorkParts:this.work.parts,uWorkCount:this.work.count,
        uLocalAmount:this.amount,uLocalFromEye:this.near.fromEye,uLocalCenter:this.near.center,
        uLocalDepth:{value:this.station[0].target.depthTexture},
        uWalkerAmount:this.walkerAmount,uWalkerFromEye:this.walker.fromEye,
        uSuitSlope:this.slope,
        uWalkerDepth:{value:this.walker.target.depthTexture},
        uBlockers:disc.blockers,uDiscSpread:disc.spread,
        uLampFromEye:this.lampEye,uLampShadow:this.lampShadow,uLampDepth:{value:this.beam.depthTexture},
      })
      if(disc.variant.on){
        shader.defines!.SOLAR_DISC=1
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',discPhysical)
      }
      if(layer==='station'){
        shader.uniforms.uLinearFeed=this.monitor
        shader.fragmentShader='uniform bool uLinearFeed;\n'+shader.fragmentShader
          .replace('#include <tonemapping_fragment>', 'if(uLinearFeed)return;\n#include <tonemapping_fragment>')
      }
      // Windows and array glass already resolve the full-resolution disc.
      const mirror=shader.uniforms.uEarthshine||shader.uniforms.uOrbitalDisc
      shader.vertexShader=shader.vertexShader
        .replace('#include <shadowmap_pars_vertex>',vertexInputs)
        .replace('#include <shadowmap_vertex>',`
          #include <shadowmap_vertex>
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vShadowPoint=mvPosition.xyz;
          #endif
        `)
      shader.fragmentShader=shader.fragmentShader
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
          StationLight sampleLight=nearbyLight(pStation,toEarth);
          irradiance+=sampleLight.reflected+groundIrradiance(toEarth)*sampleLight.sky;
          ${mirror?'':`
            vec3 planetRay=reflect(-geometryViewDir,geometryNormal);
            planetRay=normalize(mix(planetRay,geometryNormal,material.roughness*material.roughness));
            radiance+=groundRadiance(transformDirectionByInverseViewMatrix(planetRay,viewMatrix),material.roughness)
              *sampleLight.sky+sampleLight.reflected*RECIPROCAL_PI;
          `}
        `)
    }
  }
  reset(){
    this.amount.value=this.walkerAmount.value=0
    this.lampShadow.value=false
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
    const {renderer,scene,station,walker,assembly,crew,lamp}=this
    const center=focus??camera.position
    forward.copy(sun.position).normalize()
    this.amount.value=MathUtils.smoothstep(sun.intensity,.018,.107)
    this.walkerAmount.value=detailed&&(avatar||focus)?this.amount.value:0
    this.lampShadow.value=detailed&&lamp.intensity>0
    // Without sunlight the maps may be out of date by the next sunrise.
    if(!this.amount.value)this.stale.fill(true)
    const due=this.amount.value?this.due(center,forward,sun.shadow.needsUpdate):[]
    const refresh=due.includes(true)
    if(refresh||this.walkerAmount.value||this.lampShadow.value){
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
            view.project(center,forward)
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
        if(this.lampShadow.value){
          const lens=this.lampLens,size=this.limited?512:1024
          if(this.beam.width!==size)this.beam.setSize(size,size)
          lens.position.copy(lamp.position)
          // The sampling grid is mounted on the helmet. Orbiting the
          // chase camera around a resting pilot must not rotate it.
          lens.up.copy(lamp.up)
          lens.lookAt(lamp.target.position)
          lens.updateMatrixWorld()
          toShadow(lens,this.lampWorld)
          this.draw(lens,this.beam)
        }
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
      this.near.center.value[i].copy(view.blendCenter.value)
    }
    this.walker.view(camera)
    this.lampEye.value.multiplyMatrices(this.lampWorld,camera.matrixWorld)
  }
}
