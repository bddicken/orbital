import type {MobileMaps} from './mobile-maps'
import type {TextureFiltering} from './graphics'
import {LinearFilter,RepeatWrapping,SRGBColorSpace,TextureLoader,MeshStandardMaterial,MeshDepthMaterial,DoubleSide,Vector2,Vector4,type Color,type Texture} from 'three'
import {overheadResponse} from './cabin-response'
import {shields as panels} from '../station/shield-hardware'
import {maxSigns,printLayout,printRect,printAsset,printGrid} from '../station/hull-markings'
import {logisticsAxis,logisticsRings,pmmColumns,pmmRows} from '../station/pressure-plates'
import logistics from './logistics.glsl?raw'
import pressurePlates from './pressure-plates.glsl?raw'
import hullPrint from './hull-print.glsl?raw'
import handhold from './handhold.glsl?raw'
import relief from './relief-normal.glsl?raw'
import fittings from './fittings.glsl?raw'
import labWindow from './lab-window.glsl?raw'
import {portLightShader,type PortOptics} from './port-glass'
import wear from './wear.glsl?raw'
import rigid from './rigid.glsl?raw'
import insulation from './insulation.glsl?raw'
import moduleCover from './module-cover.glsl?raw'
import coverVertex from './module-cover.vert.glsl?raw'
import moduleCooling from './module-cooling.glsl?raw'
import {coolingSheets,maxCoolFaces} from '../station/cooling-sheets'
import vehicle from './vehicle.glsl?raw'
import carrier from './carrier.glsl?raw'
import film from './film.glsl?raw'
import cooling from './cooling.glsl?raw'
import {collar,keeper,nodeRows,unityRows,panelTable,stud} from '../station/node-panels'
import {adapterMarks} from '../station/adapter-panels'
import adapter from './adapter.glsl?raw'
import nodeShields from './node-shields.glsl?raw'
import shields from './shields.glsl?raw'
import earthReflection from './earth-reflection.glsl?raw'
import solarGlass from './solar-glass.glsl?raw'
import ferryWing from './ferry-wing.glsl?raw'
import photovoltaic from './photovoltaic.glsl?raw'
import blanketBox from './blanket-box.glsl?raw'
import canister from './mast-canister.glsl?raw'
import rollout from './rollout.glsl?raw'
import launchPins from './launch-pins.glsl?raw'
import throughFilm from './through-film.glsl?raw'
import service from './service.glsl?raw'
import mullions from './mullions.glsl?raw'

const fabric=/^MLI\.|PMA|Zarya|Zvezda|Russian Docking Module|Node\.MRM|Node\.MLM|^MLM$|BEAM/
const garment=/^(Zarya|Zvezda\.SM|Russian Docking Module|Node\.MRM[12]|Node\.MLM1|MLM)$/
const paint=/^Node[ .]|^ELC_Base|^Truss$|^JEM_|^PMM$|BishopMaterial/

function surfaceCoordinates(vertex:string){
  return `varying vec3 vHardware;
    varying vec3 vLocalFace;\n`+vertex.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vHardware=position*length(modelMatrix[0].xyz);
      #ifdef USE_INSTANCING
        vHardware*=length(instanceMatrix[0].xyz);
      #endif
      vLocalFace=normal;
    `)
}

export function blanketDepth(){
  const depth=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  depth.onBeforeCompile=shader=>{
    const uv='varying vec2 vBlanket;\n'
    shader.vertexShader=uv+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBlanket=uv;
    `)
    shader.fragmentShader=uv+launchPins+shader.fragmentShader.replace('void main() {',`
      void main() {
        vec2 panel=panelAt(vBlanket);
        if(pinOpen(panel,pinSeat(panel).xy,pinWidth(fwidth(panel))))discard;
    `)
  }
  return depth
}

export class Hardware {
  private grain!:Texture
  private plates!:Texture
  private foil!:Texture
  private cloth!:Texture
  private collectors!:Texture
  private xtj!:Texture
  private glass!:Texture
  private codes!:Texture
  private node?:Texture
  private printed=false
  constructor(private earthshine:Texture){}
  get nodePlates(){return !!this.node}
  rigid(m:MeshStandardMaterial){
    m.customProgramCacheKey=()=>'Rigid exterior'
    m.onBeforeCompile=shader=>{
      shader.uniforms.uMetalGrain={value:this.grain}
      shader.vertexShader=surfaceCoordinates(shader.vertexShader)
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',wear+rigid+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          rigidSurface(diffuseColor.rgb,normal,roughnessFactor,metalnessFactor);
        `)
    }
  }
  handhold(){
    const m=new MeshStandardMaterial({name:'Rail extrusion',metalness:.69,roughness:.346})
    m.customProgramCacheKey=()=>m.name
    m.onBeforeCompile=shader=>{
      shader.uniforms.uRailGrain={value:this.grain}
      shader.vertexShader='varying vec4 vRail;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float span=length(instanceMatrix[0].xyz);
        vRail=vec4(position.x*span,.5*span,position.yz);
      `)
      shader.fragmentShader='uniform sampler2D uRailGrain;\nvarying vec4 vRail;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',handhold)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(.427+.17*wear.r+.13*grain.y-.134*polish-.073*lip,.231,.57);
        `)
    }
    return m
  }
  fasteners(material:MeshStandardMaterial){
    // The same part repeats thousands of times. Sample the machined
    // finish in metres on the parent bank, including on rotating rails.
    material.customProgramCacheKey=()=>'Anodized fittings'
    material.onBeforeCompile=shader=>{
      shader.uniforms.uMetalGrain={value:this.grain}
      shader.vertexShader='varying vec3 vHardware; varying vec3 vLocalFace;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vHardware=6.3*(instanceMatrix*vec4(position,1.)).xyz;
          vLocalFace=normalize(mat3(instanceMatrix)*normal);
        `)
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+wear+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',`
          #ifdef USE_COLOR_ALPHA
            // The collar's white ceramic ring shares the metal batch.
            metalnessFactor=mix(metalnessFactor,.043,vColor.a);
            roughnessFactor=mix(roughnessFactor,.535,vColor.a);
            diffuseColor.a=1.;
          #endif
          vec3 grain=wear();
          diffuseColor.rgb*=1.+dot(grain,vec3(.213,.186,.129));
          normal=applyRelief(normal,dot(grain,vec3(.000029,.000012,.000009)));
          roughnessFactor=clamp(roughnessFactor+dot(grain,vec3(.246,.186,.12)),.21,.57);
        `)
    }
  }
  private solar(material:MeshStandardMaterial){
    const roll=material.name==='Roll-out blanket'
    const russian=material.name==='exterior-service'
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.uniforms.uEarthshine={value:this.earthshine}
      shader.uniforms.uSolarWear={value:this.grain}
      shader.uniforms.uSolarCollectors={value:roll?this.xtj:this.collectors}
      shader.uniforms.uCellGlass={value:this.glass}
      shader.uniforms.uFoil={value:this.foil}
      if(roll)shader.defines!.ROLL_OUT=1
      shader.vertexShader=`varying vec2 vBlanket;
        ${russian?'':'attribute float _sheet;'}
        varying float vWing;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vBlanket=uv;
        vWing=${russian?'0.':'_sheet'};
      `)
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',earthReflection+throughFilm+launchPins+solarGlass+photovoltaic+(russian?mullions+service:'')+'\nvoid main() {')
        .replace('#include <color_fragment>',`
          PVSurface sheet=${russian?'serviceSheet':'pvSheet'}();
          diffuseColor.rgb=sheet.color;
          #include <color_fragment>
          ${russian?'diffuseColor.rgb=mix(sheet.color,diffuseColor.rgb,.47);':''}
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 alongWing;
          normal=glassNormal(vBlanket,normal,sheet.tilt,alongWing);
          roughnessFactor=sheet.roughness;
          metalnessFactor=.04+.14*sheet.glass;
        `)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          ${russian?'reflectedLight.directSpecular*=(.33+.23*sheet.glass)*sheet.specularTint;':`
            reflectedLight.directSpecular*=.33*(1.-.98*sheet.glass);
            reflectedLight.directSpecular+=coverGlint(normal,alongWing,sheet);
          `}
          reflectedLight.indirectSpecular*=.53-.32*sheet.glass;
          totalEmissiveRadiance+=throughFilm(normal,sheet.transmitted);
          totalEmissiveRadiance+=${russian?'earthReflection(normal,sheet.glass,sheet.roughness)*sheet.specularTint':'coverEarth(normal,sheet)'}*sampleLight.sky.y;
        `)
    }
  }
  private blanketBox(material:MeshStandardMaterial){
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.uniforms.uEarthshine={value:this.earthshine}
      shader.uniforms.uMetalGrain={value:this.grain}
      shader.uniforms.uFoil={value:this.foil}
      shader.vertexShader=`varying vec2 vBox;
        varying vec3 vWidth;
        varying vec3 vSunward;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vBox=uv;
        vWidth=normalize(modelViewMatrix[1].xyz);
        vSunward=normalize(modelViewMatrix[2].xyz);
      `)
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+earthReflection+blanketBox+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',`
          boxSurface(diffuseColor.rgb,normal,roughnessFactor,metalnessFactor);
        `)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          if(vBox.x<1.5)totalEmissiveRadiance+=linerImage(normal,roughnessFactor);
          else if(vBox.x>9.5&&vBox.x<18.5)totalEmissiveRadiance+=
            earthReflection(normal,1.,roughnessFactor)*diffuseColor.rgb*4.17;
        `)
    }
  }
  private deployment(material:MeshStandardMaterial){
    const rolled=material.name==='IROSA'
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.uniforms.uShields={value:this.cloth}
      shader.uniforms.uMetalGrain={value:this.grain}
      shader.vertexShader=surfaceCoordinates(shader.vertexShader)
      if(!rolled)shader.vertexShader='varying vec2 vCover;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vCover=uv;')
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+wear+insulation+(rolled?rollout:canister)+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',
          (rolled?'rolloutSurface':'canisterSurface')+'(diffuseColor.rgb,normal,roughnessFactor,metalnessFactor);')
    }
  }
  private mullion(material:MeshStandardMaterial){
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',mullions+'\nvoid main() {\n  if(mullionsPainted()>=1.)discard;')
    }
  }
  // An anti-reflective stack still shows a bright Earth at grazing
  // incidence. The interior behind each aperture is real, so the view
  // shifts with eye position, including through a second open window.
  private window(material:MeshStandardMaterial){
    material.customProgramCacheKey=()=>material.name
    material.roughness=.103
    material.metalness=.0
    material.transparent=true
    material.depthWrite=false
    material.forceSinglePass=true
    material.onBeforeCompile=shader=>{
      shader.uniforms.uEarthshine={value:this.earthshine}
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',earthReflection+'\nvoid main() {')
        .replace('#include <opaque_fragment>',`
          float shallow=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
          vec3 globe=earthReflection(normal,1.,.084)*vec3(.84,1.,1.26)*sampleLight.sky.y;
          float opacity=mix(.432,.911,shallow);
          diffuseColor.a=opacity;
          outgoingLight=globe/(.075+.925*opacity)
            +reflectedLight.directSpecular*.64
            +reflectedLight.indirectSpecular*.073
            +vec3(.002,.005,.012);
          #include <opaque_fragment>
        `)
    }
  }
  private ferryWing(material:MeshStandardMaterial){
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.uniforms.uEarthshine={value:this.earthshine}
      shader.vertexShader=surfaceCoordinates(shader.vertexShader)
      shader.uniforms.uWear={value:this.grain}
      shader.uniforms.uReverseUV={value:new Vector2().fromArray(material.userData.reverseUV)}
      shader.uniforms.uLeaf={value:new Vector4().fromArray(material.userData.leafUV)}
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',earthReflection+throughFilm+solarGlass+ferryWing+'\nvoid main() {')
        .replace('#include <map_fragment>',`
          vec2 leaf=(vMapUv-uLeaf.xy)/uLeaf.zw;
          vec2 sideUV=gl_FrontFacing?vec2(0.):uReverseUV;
          // Resolve a close cover slide at native density. Blend in a
          // wider footprint as its rows begin to cross pixel centres.
          vec2 footprint=fwidth(leaf)*vec2(16.,51.);
          float width=1.+1.28*smoothstep(.041,.149,max(footprint.x,footprint.y));
          vec4 surface=textureGrad(map,vMapUv+sideUV,width*dFdx(vMapUv),width*dFdy(vMapUv));
          FerryWing wing=ferryWing(leaf,footprint,surface);
          diffuseColor.rgb*=wing.color;
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 alongWing;
          normal=glassNormal(leaf,normal,wing.tilt,alongWing);
          roughnessFactor=wing.roughness;
          metalnessFactor=.24-.155*wing.gloss;
        `)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.directSpecular*=(.32+.23*wing.gloss)*wing.tint;
          reflectedLight.indirectSpecular*=.48-.28*wing.gloss;
          totalEmissiveRadiance+=throughFilm(normal,wing.transmission);
          totalEmissiveRadiance+=earthReflection(normal,.22+.78*wing.gloss,wing.roughness)*wing.tint*sampleLight.sky.y;
        `)
    }
  }
  private craft(material:MeshStandardMaterial){
    if(material.name==='craft-wing')return this.ferryWing(material)
    const fan=material.name==='craft-fan',cells=fan||material.name==='craft-cells',glass=material.name==='craft-visor'
    if(cells||glass){
      // The dark windows have sealed interiors. Reflect the current
      // planet on their front surface and on the cell cover glass.
      material.customProgramCacheKey=()=>material.name
      material.onBeforeCompile=shader=>{
        shader.uniforms.uEarthshine={value:this.earthshine}
        shader.fragmentShader=shader.fragmentShader
          .replace('void main() {',earthReflection+'\nvoid main() {')
          .replace('#include <emissivemap_fragment>',cells?`
            float foil=smoothstep(.025,.18,diffuseColor.r-diffuseColor.b);
            roughnessFactor=mix(.239,.427,foil);
            metalnessFactor=mix(.155,.482,foil);
          `:'')
          .replace('#include <lights_fragment_maps>',`
            #include <lights_fragment_maps>
            totalEmissiveRadiance+=sampleLight.sky.y*${cells?
              'earthReflection(normal,.82-.49*foil,roughnessFactor)':
              'earthReflection(normal,1.,.104)*vec3(.87,1.,1.19)'};
          `)
        if(fan){
          // Use one membrane for both sides, including shadow tests.
          // The two synchronized atlas tiles have identical extents.
          shader.uniforms.uReverseUV={value:new Vector2().fromArray(material.userData.reverseUV)}
          shader.fragmentShader=shader.fragmentShader
            .replace('void main() {',throughFilm+'\nuniform vec2 uReverseUV;\nvoid main() {')
            .replace('#include <map_fragment>',`
              vec2 sideUV=gl_FrontFacing?vec2(0.):uReverseUV;
              vec3 cells=texture2D(map,vMapUv+sideUV).rgb;
              diffuseColor.rgb*=cells;
            `)
            .replace('#include <lights_fragment_end>',`
              #include <lights_fragment_end>
              // The translucent film between the strings transmits
              // direct sunlight even when seen from the active face.
              float amber=gl_FrontFacing?smoothstep(.015,.355,cells.r-cells.b):smoothstep(.175,.376,cells.g);
              amber*=1.-smoothstep(.17,.43,cells.b);
              totalEmissiveRadiance+=throughFilm(normal,vec3(.245,.082,.009)*amber);
            `)
        }
      }
    }else if(material.name==='craft-shield'||material.name==='craft-film'){
      const shield=material.name==='craft-shield'
      material.customProgramCacheKey=()=>material.name
      material.onBeforeCompile=shader=>{
        shader.uniforms.uMetalGrain={value:this.grain}
        shader.uniforms.uFoil={value:this.foil}
        shader.vertexShader=surfaceCoordinates(shader.vertexShader)
        if(shield)shader.vertexShader='varying vec2 vCarrier;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n vCarrier=uv;')
        shader.fragmentShader=shader.fragmentShader
          .replace('void main() {',relief+wear+(shield?carrier:film)+'\nvoid main() {')
          .replace('#include <normal_fragment_maps>',shield?
            'carrierSurface(diffuseColor.rgb,normal,roughnessFactor,metalnessFactor);':
            'filmSurface(normal,roughnessFactor,metalnessFactor);')
      }
    }else if(['craft-hull','craft-soft','craft-print'].includes(material.name)){
      const blanket=material.name==='craft-soft'
      material.customProgramCacheKey=()=>blanket?'vehicle blanket':'vehicle skin'
      material.onBeforeCompile=shader=>{
        shader.uniforms.uMetalGrain={value:this.grain}
        if(blanket)shader.uniforms.uShields={value:this.cloth}
        shader.vertexShader=surfaceCoordinates(shader.vertexShader)
        const detail=blanket?'#define CRAFT_INSULATION\n'+insulation:''
        shader.fragmentShader=shader.fragmentShader
          .replace('void main() {',relief+wear+detail+'\nvoid main() {')
          .replace('#include <normal_fragment_maps>',vehicle)
      }
    }
  }
  private fittings(material:MeshStandardMaterial,lab?:PortOptics){
    material.customProgramCacheKey=()=>material.name+(lab?' window':'')
    material.onBeforeCompile=shader=>{
      shader.uniforms.uMetalGrain={value:this.grain}
      shader.uniforms.uShields={value:this.cloth}
      shader.uniforms.uEarthshine={value:this.earthshine}
      if(lab){
        shader.uniforms.uLabBore={value:lab.bore}
        shader.uniforms.uLabNormal={value:lab.spec.outward}
        shader.uniforms.uLabPower={value:lab.power}
        shader.uniforms.uLabUp={value:lab.up}
        shader.uniforms.uThrough={value:lab.transmission}
        shader.uniforms.uLens={value:lab.field.lens}
        shader.uniforms.uPanelImages=lab.field.image
      }
      shader.vertexShader='varying vec2 vFinish;\n'+surfaceCoordinates(shader.vertexShader)
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=uv;')
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+wear+insulation+fittings+earthReflection+(lab?portLightShader+labWindow:'')+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',`
          fitSurface(diffuseColor.rgb,normal,roughnessFactor,metalnessFactor);
          float occlusion=diffuseColor.a;
          diffuseColor.a=1.;
        `)
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          ${lab?`
            vec3 offset=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition-uLabBore.xyz;
            if(vFinish.x<.15)totalEmissiveRadiance+=labGlass(normal,offset,vFinish.x);`:
          'if(vFinish.x<.15)totalEmissiveRadiance+=earthReflection(normal,1.,vFinish.x)*vec3(.87,1.,1.19);'}
        `)
        .replace('#include <aomap_fragment>',`
          reflectedLight.indirectDiffuse*=occlusion;
          reflectedLight.indirectSpecular*=occlusion;
          reflectedLight.directSpecular*=mix(1.,occlusion,.32);
        `)
      if(lab)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(vFinish.x>.72)
          outgoingLight=labLining(normal,nonPerturbedNormal,offset,diffuseColor.rgb*occlusion,outgoingLight);
        #include <opaque_fragment>
      `)
    }
  }
  private panel(material:MeshStandardMaterial){
    material.customProgramCacheKey=()=>material.name
    material.onBeforeCompile=shader=>{
      shader.uniforms.uMetalGrain={value:this.grain}
      if(material.name==='exterior-pvr')shader.defines!.POWER_PANEL=1
      if(material.name==='exterior-core')shader.defines!.EXPOSED_CORE=1
      if(material.name==='exterior-peeled')shader.defines!.LIFTED_SKIN=1
      shader.vertexShader='varying vec2 vPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vPanel=uv;
      `)
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+cooling+'\nvoid main() {')
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          RejectionSurface surface=radiator();
          diffuseColor.rgb*=surface.color;
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          normal=applyRelief(normal,surface.height);
          roughnessFactor=surface.roughness;
          metalnessFactor=surface.metal;
        `)
    }
  }
  async load(filtering:TextureFiltering,limited=false,mobile?:MobileMaps){
    const loader=new TextureLoader()
    // The original panel atlas is a complete fallback. Combining both
    // sheets keeps the highest detail node material at 16 samplers.
    const asset=printAsset(limited)
    const load=(url:string)=>mobile?mobile.load(url):loader.loadAsync(url)
    const [maps,glass,node,codes]=await Promise.all([
      Promise.all(['grain.webp?rev=2','plates.webp','foil.webp','insulation.webp','collectors.webp','xtj.webp']
        .map(file=>load('./models/'+file))),
      loader.loadAsync('./models/glass.webp'),
      load('./models/node-shield.webp').catch(()=>undefined),
      load(asset.url).then(map=>{
        const scale=mobile&&map.image.width===asset.width/2?2:1
        if(map.image.width*scale!==asset.width||map.image.height*scale!==asset.height){
          map.dispose()
          throw Error('Unexpected panel sheet dimensions')
        }
        this.printed=true
        return map
      }).catch(()=>loader.loadAsync('./models/panel-labels.webp?rev=3')),
    ])
    if(node){
      filtering.add(node,4)
      node.flipY=false
      this.node=node
    }
    this.glass=glass
    this.glass.flipY=false
    this.glass.generateMipmaps=false
    this.glass.minFilter=LinearFilter
    for(const map of maps){
      map.flipY=false
      filtering.add(map,4)
    }
    this.grain=maps[0]
    this.grain.wrapS=this.grain.wrapT=RepeatWrapping
    this.plates=maps[1]
    this.foil=maps[2]
    this.foil.wrapS=this.foil.wrapT=RepeatWrapping
    this.cloth=maps[3]
    this.cloth.wrapS=this.cloth.wrapT=RepeatWrapping
    this.collectors=maps[4]
    this.collectors.wrapS=this.collectors.wrapT=RepeatWrapping
    this.xtj=maps[5]
    this.xtj.wrapS=this.xtj.wrapT=RepeatWrapping
    this.codes=codes
    codes.flipY=false
    codes.colorSpace=SRGBColorSpace
    filtering.add(codes,limited?2:8)
  }
  cabin(m:MeshStandardMaterial,power:Vector4){
    const prepare=m.onBeforeCompile
    const key=m.customProgramCacheKey()+' cabin light'
    m.customProgramCacheKey=()=>key
    m.onBeforeCompile=(shader,renderer)=>{
      prepare.call(m,shader,renderer)
      shader.uniforms.uCabinPower={value:power}
      shader.vertexShader='attribute vec2 _cabin; varying vec2 vCabin;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vCabin=vec2(2.*_cabin.x*_cabin.x,_cabin.y);
        `)
      shader.fragmentShader='uniform vec4 uCabinPower; varying vec2 vCabin;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance+=diffuseColor.rgb*(uCabinPower.rgb*vCabin.x+uCabinPower.w*vCabin.y);
        `)
    }
  }
  hatch(m:MeshStandardMaterial,weights:Vector4,tint:Color){
    const prepare=m.onBeforeCompile
    const key=m.customProgramCacheKey()+' crew lock'
    m.customProgramCacheKey=()=>key
    m.onBeforeCompile=(shader,renderer)=>{
      prepare.call(m,shader,renderer)
      shader.uniforms.uHatchWeights={value:weights}
      shader.uniforms.uHatchTint={value:tint}
      shader.vertexShader='uniform vec4 uHatchWeights; attribute vec4 _hatch; varying vec2 vHatch;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vHatch.x=dot(_hatch*_hatch,uHatchWeights);
          // The lining and bore face the room. Station probes on the
          // other side of the closed blanket have no view into them.
          float exposed=dot(uHatchWeights.zw,vec2(.68,1.));
          vHatch.y=mix(1.,exposed,smoothstep(0.,.012,_hatch.y));
        `)
      // Apply the same diffuse response as the room on the other side
      // of the seal. The monochrome samples carry the two lamps' shape.
      shader.fragmentShader=overheadResponse+'uniform vec3 uHatchTint; varying vec2 vHatch;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.indirectDiffuse*=vHatch.y;
          reflectedLight.indirectSpecular*=vHatch.y;
          vec3 lampTint=vec3(.975,1.,1.026)*overheadLight(uHatchTint,vHatch.x);
          reflectedLight.indirectDiffuse+=material.diffuseContribution*lampTint*(2.23*vHatch.x);
        `)
    }
  }
  visibility(m:MeshStandardMaterial){
    const prepare=m.onBeforeCompile
    const key=m.customProgramCacheKey()+' baked visibility'
    m.customProgramCacheKey=()=>key
    m.onBeforeCompile=(shader,renderer)=>{
      prepare.call(m,shader,renderer)
      shader.vertexShader='attribute float _visibility; varying float vVisibility;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vVisibility=_visibility;
        `)
      shader.fragmentShader='varying float vVisibility;\n'+shader.fragmentShader
        .replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          // The mesh stores hemispherical visibility. Keep contact in
          // the indirect light and let the solar map handle direct light.
          reflectedLight.indirectDiffuse*=vVisibility;
          reflectedLight.indirectSpecular*=vVisibility;
          reflectedLight.directDiffuse*=mix(1.,vVisibility,.25);
          reflectedLight.directSpecular*=mix(1.,vVisibility,.37);
        `)
    }
  }
  finish(m:MeshStandardMaterial,lab?:PortOptics) {
    const name=m.name
    if(name==='EVA fittings')return this.fittings(m,lab)
    if(name==='EVA stencil'){
      m.polygonOffset=true
      m.polygonOffsetFactor=-1
      m.polygonOffsetUnits=-1
      return
    }
    if(name.startsWith('craft-'))return this.craft(m)
    if(name==='exterior-glazing')return this.window(m)
    if(name==='exterior-mullion')return this.mullion(m)
    if(name==='exterior-laminate')return this.blanketBox(m)
    if(name==='exterior-shield'||name==='IROSA')return this.deployment(m)
    if(name==='Hinge stabilizers'){
      // White tape covers the wire pairs and most of each toggle.
      m.metalness=.024
      m.roughness=.575
      return
    }
    if(name==='Silicon blanket'||name==='Roll-out blanket'||name==='exterior-service')return this.solar(m)
    if(/^exterior-(ceramic|core|peeled|pvr)$/.test(name))return this.panel(m)
    const blanket=fabric.test(name)
    const covered=garment.test(name)
    const panel=panels.get(name)
    const unity=name==='Node 1'
    const section=panel?.section??(unity?5:name==='Node 2_3'&&this.node?6:0)
    const grid=section>=5?panelTable(unity):undefined
    if(!section&&!blanket&&!paint.test(name))return
    const adapterMap=name==='PMA'?adapterMarks():undefined
    const row=this.printed?printLayout(name):undefined
    const key=name==='JEM_PS'?'logistics':name==='PMM'?'pressure plates':
      grid?'node panels':adapterMap?'adapter covers':panel?'shield surface':
      covered?'module insulation':blanket?'insulated surface':'painted surface'
    m.customProgramCacheKey=()=>row===undefined?key:key+' printed'
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        uShields:{value:section===6?this.node:covered?this.cloth:this.plates},uMetalGrain:{value:this.grain},uCodes:{value:this.codes},
        uPanelGrid:{value:this.printed?printGrid:[8,64]},
        uPlate:{value:panel?.tile??new Vector4()},
        uModule:{value:section},uBlanket:{value:blanket?name==='MLI.Generic'?.89:.67:0},
      })
      shader.vertexShader=surfaceCoordinates(shader.vertexShader)
      if(blanket)shader.defines!.INSULATED=1
      if(panel)shader.defines!.MODULE_SHIELD=1
      let surface=shields
      if(covered){
        Object.assign(shader.uniforms,coolingSheets(name))
        shader.defines!.COOL_CAPACITY=maxCoolFaces
        shader.vertexShader=coverVertex+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            vCoverId=_element;
            vCoverPosition=(modelMatrix*vec4(transformed,1.)).xyz;
            #ifdef USE_MAP
              vSheet=coolingChart(vMapUv);
            #else
              vSheet=vec4(0.);
            #endif
          `)
        const cover=pressurePlates+moduleCooling+moduleCover
        surface='#define MODULE_COVER\n'+insulation+shields.replace('Finish hardware(',cover+'\nFinish hardware(')
      }else if(adapterMap){
        shader.uniforms.uAdapterMarks={value:adapterMap}
        shader.vertexShader='attribute float _element; flat varying float vAdapter;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            vAdapter=_element==326.?4.:_element==336.?5.:6.;
          `)
        surface='#define ADAPTER_COVERS\n'+shields.replace('Finish hardware(',adapter+'\nFinish hardware(')
      }else if(grid){
        shader.uniforms.uNodeGrid={value:grid}
        shader.uniforms.uCollar={value:new Vector2().fromArray(collar)}
        shader.uniforms.uKeeper={value:new Vector2().fromArray(keeper)}
        shader.uniforms.uStud={value:new Vector2().fromArray(stud)}
        shader.uniforms.uRows={value:unity?unityRows:nodeRows}
        shader.vertexShader='attribute float _element; flat varying float vNodeId;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            // The same atlases also hold caps, covers and the PMAs.
            vNodeId=_element==305.?1.:_element==317.?2.:_element==320.?3.:0.;
          `)
        surface='#define NODE_SHIELDS\n'+shields.replace('Finish hardware(',nodeShields+'\nFinish hardware(')
      }
      if(name==='JEM_PS'){
        shader.uniforms.uAxis={value:logisticsAxis}
        shader.uniforms.uRings={value:logisticsRings}
        shader.uniforms.uType={value:this.printed?printRect('jlp'):new Vector4()}
        shader.vertexShader='varying vec3 vLogistics;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vLogistics=(modelMatrix*vec4(position,1.)).xyz;
        `)
        surface='#define LOGISTICS\n'+shields.replace('Finish hardware(',pressurePlates+logistics+'\nFinish hardware(')
      }else if(name==='PMM'){
        shader.uniforms.uColumns={value:pmmColumns.flat()}
        shader.uniforms.uRows={value:pmmRows.flat()}
        surface='#define PRESSURE_PLATES\n'+shields.replace('Finish hardware(',pressurePlates+'\nFinish hardware(')
      }
      if(row!==undefined){
        shader.defines={...shader.defines,PRINT_CAPACITY:maxSigns}
        Object.assign(shader.uniforms,row)
        surface+='\n'+hullPrint
      }
      shader.fragmentShader=shader.fragmentShader
        .replace('void main() {',relief+wear+surface+'\nvoid main() {')
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          #ifdef USE_MAP
            Finish finish=hardware(diffuseColor.rgb,vMapUv);
            ${row===undefined?'':'if(dot(vViewPosition,vViewPosition)<1764.)hullPrint(finish,vMapUv);'}
          #else
            Finish finish=hardware(diffuseColor.rgb,vec2(0.));
          #endif
          diffuseColor.rgb=finish.color;
        `)
        .replace('#include <normal_fragment_maps>',`
          vec3 unperturbed=normal;
          #include <normal_fragment_maps>
          vec2 gradient=vec2(dFdx(finish.height),dFdy(finish.height))+finish.relief;
          normal=reliefNormal(mix(normal,unperturbed,finish.replace),gradient);
          metalnessFactor=clamp(metalnessFactor*(1.-finish.replace)+finish.metal,0.,.94);
          roughnessFactor=clamp(roughnessFactor*(1.-finish.replace)+finish.roughness,.19,1.);
        `)
    }
  }
}
